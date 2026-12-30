import { Porter, source } from "@priemskiyyy/porter";
import type { DestinationEffect, PorterErrorCode } from "@priemskiyyy/porter";
import { createTestClock } from "@priemskiyyy/porter/mock";
import {
  createApiError,
  createFakeSupabaseStorage,
  createUnknownError,
} from "src/fakeSupabaseStorage.fixture";
import { supabase } from "src/supabase";
import type { SupabaseErrorLike } from "src/types/SupabaseErrorLike";
import { afterEach, expect, test, vi } from "vitest";

afterEach(() => {
  vi.unstubAllGlobals();
});

const NOW = 1_760_000_000_000;

const encoder = new TextEncoder();

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const photo = () =>
  source.bytes(encoder.encode("jpeg bytes"), { contentType: "image/jpeg" });

const createPorter = (
  fake = createFakeSupabaseStorage(),
  access: { expiresIn?: number } = {},
) => {
  const clock = createTestClock({ now: NOW });

  const porter = new Porter({
    storages: { photos: supabase({ sdk: fake.sdk, bucket: "photos", access }) },
    retry: { attempts: 1 },
    clock,
  });

  return { fake, clock, photos: porter.storage("photos") };
};

// An upload that answers only once the test lets it.
const createHeldUpload = () => {
  let release = () => {};

  const fake = createFakeSupabaseStorage({
    beforeAnswer: () =>
      new Promise<void>((resolve) => {
        release = resolve;
      }),
  });

  return { fake, release: () => release() };
};

test("a create uploads to the bucket with upsert off, its content type and custom metadata", async () => {
  const { fake, photos } = createPorter();

  const outcome = await photos.file("cat.jpg").write(photo(), {
    mode: "create",
    metadata: { custom: { album: "summer" } },
  }).result;

  expect(fake.calls).toEqual(["from:photos", "upload:cat.jpg"]);
  expect(fake.uploads).toEqual([
    {
      path: "cat.jpg",
      body: encoder.encode("jpeg bytes"),
      options: {
        contentType: "image/jpeg",
        upsert: false,
        headers: { "x-metadata": btoa('{"album":"summer"}') },
      },
    },
  ]);
  expect(fake.object("photos/cat.jpg")?.metadata).toEqual({ album: "summer" });
  expect(outcome).toMatchObject({
    status: "succeeded",
    effect: "committed",
    result: {
      completion: "provider",
      metadata: {
        size: 10,
        contentType: "image/jpeg",
        modified: null,
        custom: { album: "summer" },
      },
    },
  });
});

test("Supabase's refusal of an existing file fails a create with ALREADY_EXISTS and no effect", async () => {
  const { fake, photos } = createPorter();

  fake.seed("photos/cat.jpg", encoder.encode("first"));

  expect(
    await photos.file("cat.jpg").write(photo(), { mode: "create" }).result,
  ).toMatchObject({
    status: "failed",
    effect: "none",
    error: { code: "ALREADY_EXISTS" },
  });
  expect(fake.object("photos/cat.jpg")?.bytes).toEqual(encoder.encode("first"));
});

test("an upsert replaces an existing file", async () => {
  const { fake, photos } = createPorter();

  fake.seed("photos/cat.jpg", encoder.encode("first"));

  expect(
    (await photos.file("cat.jpg").write(photo(), { mode: "upsert" }).result)
      .status,
  ).toBe("succeeded");
  expect(fake.uploads[0]?.options.upsert).toBe(true);
  expect(fake.object("photos/cat.jpg")?.bytes).toEqual(
    encoder.encode("jpeg bytes"),
  );
});

test("the effective content type reaches Supabase, for a retyped Blob and for bytes without one", async () => {
  const { fake, photos } = createPorter();
  const blob = new Blob(["# Notes"], { type: "text/plain" });

  await photos.file("notes.md").write(source.blob(blob), {
    mode: "create",
    metadata: { contentType: "text/markdown" },
  }).result;
  await photos
    .file("data.bin")
    .write(source.bytes(new Uint8Array([1, 2])), { mode: "create" }).result;

  expect(fake.object("photos/notes.md")?.contentType).toBe("text/markdown");
  expect(fake.object("photos/data.bin")?.contentType).toBe(
    "application/octet-stream",
  );
});

test("while the upload is in flight the effect is unknown and progress is 0 of the total, then the total", async () => {
  const { fake, release } = createHeldUpload();
  const { photos } = createPorter(fake);
  const transfer = photos.file("cat.jpg").write(photo(), { mode: "create" });

  await flush();

  expect(transfer.state.get()).toMatchObject({
    status: "running",
    stage: "transferring",
    effect: "unknown",
    progress: { transferred: 0, total: 10 },
  });

  release();

  expect(await transfer.result).toMatchObject({
    status: "succeeded",
    progress: { transferred: 10, total: 10 },
  });
});

test("an upload cancelled in flight runs to its end, so the effect stays unknown", async () => {
  const { fake, release } = createHeldUpload();
  const { photos } = createPorter(fake);
  const transfer = photos.file("cat.jpg").write(photo(), { mode: "create" });

  await flush();
  transfer.cancel();
  release();
  await flush();

  expect(await transfer.result).toMatchObject({
    status: "cancelled",
    effect: "unknown",
  });
  expect(fake.object("photos/cat.jpg")).not.toBeNull();
});

test("custom metadata on a bytes write reaches Supabase as UTF-8, whatever characters it holds", async () => {
  const cases = [
    { name: "Müller" },
    { city: "東京" },
    { name: "Müller", city: "東京", plain: "ok" },
    {},
  ];

  for (const custom of cases) {
    const { fake, photos } = createPorter();

    const outcome = await photos.file("cat.jpg").write(photo(), {
      mode: "create",
      metadata: { custom },
    }).result;

    expect(outcome).toMatchObject({
      status: "succeeded",
      result: { metadata: { custom } },
    });
    expect(fake.object("photos/cat.jpg")?.metadata).toEqual(custom);
    expect(await photos.file("cat.jpg").stat()).toMatchObject({
      status: "found",
      metadata: { custom },
    });
  }
});

test("an upload the client throws instead of answering fails PROVIDER with the effect none", async () => {
  const fake = createFakeSupabaseStorage();
  const failure = new TypeError("The client could not build the request");

  const porter = new Porter({
    storages: {
      photos: supabase({
        sdk: {
          from: (bucket) => ({
            ...fake.sdk.from(bucket),
            upload: () => Promise.reject(failure),
          }),
        },
        bucket: "photos",
      }),
    },
    retry: { attempts: 1 },
  });

  const outcome = await porter
    .storage("photos")
    .file("cat.jpg")
    .write(photo(), { mode: "create" }).result;

  expect(outcome).toMatchObject({
    status: "failed",
    effect: "none",
    error: { code: "PROVIDER", cause: failure },
  });
});

test("custom metadata on a Blob write goes through the SDK's own form field", async () => {
  const { fake, photos } = createPorter();
  const custom = { city: "東京", name: "Müller" };

  await photos
    .file("cat.jpg")
    .write(source.blob(new Blob(["jpeg"], { type: "image/jpeg" })), {
      mode: "create",
      metadata: { custom },
    }).result;

  expect(fake.uploads[0]?.options).toEqual({
    contentType: "image/jpeg",
    upsert: false,
    metadata: custom,
  });
  expect(fake.object("photos/cat.jpg")?.metadata).toEqual(custom);
});

test("a Blob on React Native, whose FormData sends no Blob bytes, is refused UNSUPPORTED before any request", async () => {
  vi.stubGlobal(
    "FormData",
    class {
      getParts() {
        return [];
      }
    },
  );

  const { fake, photos } = createPorter(
    createFakeSupabaseStorage({ reactNative: true }),
  );

  const outcome = await photos
    .file("cat.jpg")
    .write(source.blob(new Blob(["jpeg"], { type: "image/jpeg" })), {
      mode: "create",
    }).result;

  expect(outcome).toMatchObject({
    status: "failed",
    effect: "none",
    error: { code: "UNSUPPORTED" },
  });
  expect(fake.calls).toEqual([]);
  expect(fake.object("photos/cat.jpg")).toBeNull();
});

test("bytes on React Native are uploaded whole", async () => {
  vi.stubGlobal(
    "FormData",
    class {
      getParts() {
        return [];
      }
    },
  );

  const { fake, photos } = createPorter(
    createFakeSupabaseStorage({ reactNative: true }),
  );

  expect(
    (await photos.file("cat.jpg").write(photo(), { mode: "create" }).result)
      .status,
  ).toBe("succeeded");
  expect(fake.object("photos/cat.jpg")?.bytes).toEqual(
    encoder.encode("jpeg bytes"),
  );
});

test("keys a URL would misread each address their own object", async () => {
  const { fake, photos } = createPorter();

  const keys = ["a?1.png", "a?2.png", "Report #3.pdf", "100%.png", "a%20b.txt"];

  for (const key of keys) {
    await photos.file(key).write(source.bytes(encoder.encode(key)), {
      mode: "create",
    }).result;
  }

  for (const key of keys) {
    expect(fake.object(`photos/${key}`)?.bytes).toEqual(encoder.encode(key));
    expect(await photos.file(key).text({ size: { maximum: 64 } })).toEqual({
      status: "found",
      value: key,
    });
    expect(await photos.file(key).stat()).toMatchObject({ status: "found" });
  }

  expect(await photos.file("a?1.png").remove()).toEqual({ status: "removed" });
  expect(fake.object("photos/a?2.png")).not.toBeNull();
});

test("a signed URL serves the object of the key it was asked for, for every character Supabase's decodeURI and encodeURI round trip keeps", async () => {
  const { fake, photos } = createPorter();

  const keys = [
    "a&b.png",
    "a+b.png",
    "a=b.png",
    "a,b.png",
    "a;b.png",
    "a:b.png",
    "a@b.png",
    "a$b.png",
    "100%.png",
    "a%23b.png",
    "a%26b.png",
    "a b.png",
    "é.png",
  ];

  for (const key of keys) {
    fake.seed(`photos/${key}`, encoder.encode(key));
  }

  fake.seed("photos/dir/sub dir/a&b.png", encoder.encode("nested"));

  const nested = await photos
    .scope("dir")
    .scope("sub dir")
    .file("a&b.png")
    .access();

  expect(nested.status === "granted" && fake.openSignedUrl(nested.uri)).toEqual(
    encoder.encode("nested"),
  );

  for (const key of keys) {
    const answer = await photos.file(key).access();

    expect(
      answer.status === "granted" && fake.openSignedUrl(answer.uri),
    ).toEqual(encoder.encode(key));
  }
});

test("a key with a ? is signed for its own object, in a folder too", async () => {
  const { fake, photos } = createPorter();

  fake.seed("photos/a?1.png", encoder.encode("flat"));
  fake.seed("photos/dir?/c?.png", encoder.encode("nested"));

  const flat = await photos.file("a?1.png").access();
  const nested = await photos.scope("dir?").file("c?.png").access();

  expect(flat.status === "granted" && fake.openSignedUrl(flat.uri)).toEqual(
    encoder.encode("flat"),
  );
  expect(nested.status === "granted" && fake.openSignedUrl(nested.uri)).toEqual(
    encoder.encode("nested"),
  );
});

test("a read after an upsert returns the new bytes, not a response the HTTP cache kept", async () => {
  const { photos } = createPorter();
  const file = photos.file("cat.jpg");

  await file.write(source.bytes(encoder.encode("first")), { mode: "upsert" })
    .result;

  expect(await file.text({ size: { maximum: 64 } })).toEqual({
    status: "found",
    value: "first",
  });

  await file.write(source.bytes(encoder.encode("second")), { mode: "upsert" })
    .result;

  expect(await file.text({ size: { maximum: 64 } })).toEqual({
    status: "found",
    value: "second",
  });
});

test("remove fails with the follow-up info's error unless it says the object is missing", async () => {
  const cases: [SupabaseErrorLike, PorterErrorCode][] = [
    [createApiError(500, "500"), "UNAVAILABLE"],
    [createApiError(403, "403"), "UNAUTHORIZED"],
    [createUnknownError(new TypeError("Failed to fetch")), "NETWORK"],
  ];

  for (const [error, code] of cases) {
    const { fake, photos } = createPorter();

    fake.seed("photos/cat.jpg", encoder.encode("jpeg"));
    fake.protectDeletes();
    fake.fail("info", error);

    expect(await photos.file("cat.jpg").remove()).toMatchObject({
      status: "failed",
      error: { code },
    });
  }
});

// What Storage 1.112 answers to a stat and a download whose login has ended. Older clients pass on no code.
test.each([
  createApiError(400, "404", "NoSuchBucket"),
  createApiError(400, "404", undefined, "Bucket not found"),
])(
  "a bucket Supabase does not find is a failure, not a missing file",
  async (error) => {
    const { fake, photos } = createPorter();
    const file = photos.file("cat.jpg");
    const failed = { status: "failed", error: { code: "NOT_FOUND" } };

    fake.seed("photos/cat.jpg", encoder.encode("jpeg"));
    fake.protectDeletes();
    fake.fail("info", error);
    fake.fail("download", error);
    fake.fail("createSignedUrl", error);

    expect(await file.stat()).toMatchObject(failed);
    expect(await file.bytes({ size: { maximum: 64 } })).toMatchObject(failed);
    expect(await file.remove()).toMatchObject(failed);
    expect(await file.access()).toMatchObject(failed);
  },
);

test.each([
  createApiError(400, "400", "InvalidKey"),
  createApiError(400, "400", undefined, "Invalid key: 東京.txt"),
])(
  "a key Supabase refuses is UNSUPPORTED and stores nothing",
  async (error) => {
    const { fake, photos } = createPorter();

    fake.fail("upload", error);

    expect(
      await photos.file("東京.txt").write(photo(), { mode: "create" }).result,
    ).toMatchObject({
      status: "failed",
      effect: "none",
      error: { code: "UNSUPPORTED", cause: error },
    });
  },
);

test("a remove that a policy silently refused fails UNAUTHORIZED instead of answering missing", async () => {
  const { fake, photos } = createPorter();

  fake.seed("photos/cat.jpg", encoder.encode("jpeg"));
  fake.protectDeletes();

  expect(await photos.file("cat.jpg").remove()).toMatchObject({
    status: "failed",
    error: { code: "UNAUTHORIZED" },
  });
  expect(await photos.file("absent.jpg").remove()).toEqual({
    status: "missing",
  });
  expect(fake.object("photos/cat.jpg")).not.toBeNull();
});

test("a write cancelled as it begins to transfer calls Supabase nothing", async () => {
  const { fake, photos } = createPorter();
  const transfer = photos.file("cat.jpg").write(photo(), { mode: "create" });

  transfer.state.subscribe(() => {
    const state = transfer.state.get();

    if (state.status === "running" && state.stage === "transferring") {
      transfer.cancel();
    }
  });

  expect(await transfer.result).toMatchObject({
    status: "cancelled",
    effect: "none",
  });

  await flush();

  expect(fake.calls).toEqual([]);
});

const WRITE_FAILURES: [
  string,
  SupabaseErrorLike,
  PorterErrorCode,
  DestinationEffect,
][] = [
  [
    "HTTP 400 with 409 in the body",
    createApiError(400, "409"),
    "ALREADY_EXISTS",
    "none",
  ],
  [
    "HTTP 400 with a Duplicate code",
    createApiError(400, "400", "Duplicate"),
    "ALREADY_EXISTS",
    "none",
  ],
  ["HTTP 409", createApiError(409, "409"), "ALREADY_EXISTS", "none"],
  ["HTTP 401", createApiError(401, "401"), "UNAUTHORIZED", "none"],
  [
    "HTTP 403 with a named code",
    createApiError(403, "AccessDenied"),
    "UNAUTHORIZED",
    "none",
  ],
  [
    "HTTP 400 with 404 in the body",
    createApiError(400, "404"),
    "NOT_FOUND",
    "none",
  ],
  [
    "HTTP 413 as strings and numbers",
    createApiError("413", 413),
    "SIZE_LIMIT",
    "none",
  ],
  [
    "HTTP 400 with 415 in the body",
    createApiError(400, "415"),
    "CONTENT_TYPE_REJECTED",
    "none",
  ],
  ["HTTP 429", createApiError(429, "429"), "RATE_LIMITED", "none"],
  [
    "HTTP 400 with an InvalidJWT code, an expired session",
    createApiError(400, "400", "InvalidJWT"),
    "UNAUTHORIZED",
    "none",
  ],
  ["HTTP 400 of another kind", createApiError(400, "400"), "PROVIDER", "none"],
  ["HTTP 503", createApiError(503, "503"), "UNAVAILABLE", "unknown"],
  [
    "HTTP 400 with 500 in the body",
    createApiError(400, "500"),
    "UNAVAILABLE",
    "unknown",
  ],
  [
    "a fetch TypeError",
    createUnknownError(new TypeError("Failed to fetch")),
    "NETWORK",
    "unknown",
  ],
  [
    "an unreadable answer",
    createUnknownError(new SyntaxError("Unexpected end of JSON input")),
    "PROVIDER",
    "unknown",
  ],
];

test("each Supabase error fails the write with its code, the error as cause and no provider text", async () => {
  for (const [, error, code, effect] of WRITE_FAILURES) {
    const { fake, photos } = createPorter();

    fake.fail("upload", error);

    const outcome = await photos.file("cat.jpg").write(photo(), {
      mode: "create",
    }).result;

    expect(outcome).toMatchObject({
      status: "failed",
      effect,
      error: { code },
    });
    expect(outcome.status === "failed" && outcome.error.cause).toBe(error);
    expect(outcome.status === "failed" && outcome.error.message).not.toContain(
      error.message,
    );
  }
});

test("a refusal fails stat, read, remove and access instead of reading as missing", async () => {
  const { fake, photos } = createPorter();
  const refusal = createApiError(403, "403");
  const file = photos.file("cat.jpg");

  fake.fail("info", refusal);
  fake.fail("download", refusal);
  fake.fail("remove", refusal);
  fake.fail("createSignedUrl", refusal);

  const answers = [
    await file.stat(),
    await file.bytes({ size: { maximum: 64 } }),
    await file.remove(),
    await file.access(),
  ];

  const failed = { status: "failed", error: { code: "UNAUTHORIZED" } };

  expect(answers).toMatchObject([failed, failed, failed, failed]);
});

test("stat answers what Supabase reports, keeping string custom metadata, and a missing object as missing", async () => {
  const { fake, photos } = createPorter();

  fake.seed("photos/cat.jpg", encoder.encode("jpeg"), {
    contentType: "image/jpeg",
    metadata: { album: "summer", rating: 5 },
  });

  expect(await photos.file("cat.jpg").stat()).toEqual({
    status: "found",
    metadata: {
      size: 4,
      contentType: "image/jpeg",
      modified: { at: 1_760_000_000_000 },
      custom: { album: "summer" },
    },
  });
  expect(await photos.file("dog.jpg").stat()).toEqual({ status: "missing" });
});

test("read answers the bytes over the operation's signal, and a missing object as missing", async () => {
  const { fake, photos } = createPorter();

  fake.seed("photos/note.txt", encoder.encode("Hello"));

  expect(
    await photos.file("note.txt").bytes({ size: { maximum: 64 } }),
  ).toEqual({ status: "found", value: encoder.encode("Hello") });
  expect(fake.signals[0]).toBeInstanceOf(AbortSignal);
  expect(
    await photos.file("absent.txt").bytes({ size: { maximum: 64 } }),
  ).toEqual({ status: "missing" });
});

// React Native 0.86's FileReader answers the bytes through onload, as
// Libraries/Blob/FileReader.js does.
class ReactNativeFileReader {
  result: ArrayBuffer | null = null;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  error: Error | null = null;

  readAsArrayBuffer(blob: Blob) {
    Blob.prototype.arrayBuffer.call(blob).then((buffer) => {
      this.result = buffer;
      this.onload?.();
    });
  }
}

test("in React Native, whose Blob has no arrayBuffer, a read goes through FileReader", async () => {
  vi.stubGlobal("FileReader", ReactNativeFileReader);

  const { fake, photos } = createPorter(
    createFakeSupabaseStorage({ reactNative: true }),
  );

  fake.seed("photos/note.txt", encoder.encode("Hello"));

  expect(
    await photos.file("note.txt").bytes({ size: { maximum: 64 } }),
  ).toEqual({ status: "found", value: encoder.encode("Hello") });
});

test("a download whose body breaks off is NETWORK, with fetch's error as the cause", async () => {
  const { fake, photos } = createPorter();
  const terminated = new TypeError("terminated");

  fake.seed("photos/cat.jpg", encoder.encode("jpeg bytes"));
  fake.breakBody(terminated);

  expect(
    await photos.file("cat.jpg").bytes({ size: { maximum: 64 } }),
  ).toMatchObject({
    status: "failed",
    error: { code: "NETWORK", cause: terminated },
  });
});

test("a download that fails for another reason than the connection stays PROVIDER", async () => {
  const { fake, photos } = createPorter();
  const unreadable = new DOMException("No room.", "NotReadableError");

  fake.seed("photos/cat.jpg", encoder.encode("jpeg bytes"));
  fake.breakBody(unreadable);

  expect(
    await photos.file("cat.jpg").bytes({ size: { maximum: 64 } }),
  ).toMatchObject({
    status: "failed",
    error: { code: "PROVIDER", cause: unreadable },
  });
});

test("a client that cannot make the request of a download is PROVIDER, whatever it throws", async () => {
  const porter = new Porter({
    storages: {
      photos: supabase({
        sdk: {
          from: () => {
            throw new TypeError("storage is not set up");
          },
        },
        bucket: "photos",
      }),
    },
  });

  expect(
    await porter
      .storage("photos")
      .file("cat.jpg")
      .bytes({ size: { maximum: 64 } }),
  ).toMatchObject({ status: "failed", error: { code: "PROVIDER" } });
});

test("a read over its maximum is refused before the downloaded bytes are read", async () => {
  const { fake, photos } = createPorter();

  fake.seed("photos/large.bin", new Uint8Array(64));

  expect(
    await photos.file("large.bin").bytes({ size: { maximum: 8 } }),
  ).toMatchObject({ status: "failed", error: { code: "SIZE_LIMIT" } });
  expect(fake.calls).toEqual(["from:photos", "download:large.bin"]);
});

test("remove answers removed, then missing once Supabase removes nothing", async () => {
  const { fake, photos } = createPorter();

  fake.seed("photos/cat.jpg", encoder.encode("jpeg"));

  expect(await photos.file("cat.jpg").remove()).toEqual({ status: "removed" });
  expect(await photos.file("cat.jpg").remove()).toEqual({ status: "missing" });
  expect(fake.calls).toContain("remove:cat.jpg");
});

test("access signs for the configured seconds and expires on the Porter clock", async () => {
  const { fake, clock, photos } = createPorter(createFakeSupabaseStorage(), {
    expiresIn: 600,
  });

  fake.seed("photos/cat.jpg", encoder.encode("jpeg"));
  clock.advance(5_000);

  expect(await photos.file("cat.jpg").access()).toMatchObject({
    status: "granted",
    uri: "https://project.supabase.co/storage/v1/object/sign/photos/cat.jpg?token=600",
    expires: { at: NOW + 5_000 + 600_000 },
  });
  expect(await photos.file("dog.jpg").access()).toEqual({ status: "missing" });
});

test("a signed URL lifetime Supabase cannot sign is refused when the storage is created", () => {
  const { sdk } = createFakeSupabaseStorage();

  for (const expiresIn of [0, 1.5, -60]) {
    expect(() =>
      supabase({ sdk, bucket: "photos", access: { expiresIn } }),
    ).toThrow(expect.objectContaining({ code: "INVALID_CONFIGURATION" }));
  }
});

test("constructing the storage and a file reference calls Supabase nothing, not even from", () => {
  const { fake, photos } = createPorter();

  photos.scope("albums").file("cat.jpg");

  expect(fake.calls).toEqual([]);
});
