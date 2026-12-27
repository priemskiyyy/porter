import { Porter, PorterError, source } from "@priemskiyyy/porter";
import type {
  DestinationEffect,
  PorterErrorCode,
  Source,
} from "@priemskiyyy/porter";
import { createTestClock } from "@priemskiyyy/porter/mock";
import { createFakeFirebaseStorage } from "src/fakeFirebaseStorage.fixture";
import type { FakeUploadAnswer } from "src/fakeFirebaseStorage.fixture";
import { firebase } from "src/firebase";
import { expect, test } from "vitest";

const encoder = new TextEncoder();

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const photo = () =>
  source.bytes(encoder.encode("jpeg bytes"), { contentType: "image/jpeg" });

const createPorter = (answers: FakeUploadAnswer[] = []) => {
  const fake = createFakeFirebaseStorage({ answers });

  const porter = new Porter({
    storages: { photos: firebase({ sdk: fake.sdk, storage: fake.storage }) },
    retry: { attempts: 1 },
  });

  return { fake, photos: porter.storage("photos") };
};

// Runs one attempt of a write session directly, recording every report it
// makes, since Porter publishes only the last effect and throttles progress.
const runAttempt = (
  answers: FakeUploadAnswer[],
  input: Source<"blob" | "bytes">,
) => {
  const fake = createFakeFirebaseStorage({ answers });
  const controller = new AbortController();
  const reports: string[] = [];

  const session = firebase({
    sdk: fake.sdk,
    storage: fake.storage,
  }).operations.write.createSession({
    key: "cat.jpg",
    mode: "upsert",
    source: input,
    metadata: { contentType: "image/jpeg", custom: {} },
  });

  const result = session.run({
    signal: controller.signal,
    clock: createTestClock(),
    stage: (stage) => {
      reports.push(`stage:${stage}`);
    },
    progress: (transferred, total) => {
      reports.push(`progress:${transferred}/${total}`);
    },
    effect: (effect) => {
      reports.push(`effect:${effect}`);
    },
  });

  return { fake, controller, reports, result };
};

test("a write uploads with its content type and custom metadata, and answers what the server stored", async () => {
  const { fake, photos } = createPorter();

  const outcome = await photos
    .scope("albums")
    .file("cat.jpg")
    .write(photo(), {
      mode: "upsert",
      metadata: { custom: { album: "summer" } },
    }).result;

  expect(fake.uploads).toEqual([
    {
      path: "albums/cat.jpg",
      data: encoder.encode("jpeg bytes"),
      metadata: {
        contentType: "image/jpeg",
        customMetadata: { album: "summer" },
      },
    },
  ]);
  expect(outcome).toMatchObject({
    status: "succeeded",
    effect: "committed",
    result: {
      metadata: {
        size: 10,
        contentType: "image/jpeg",
        modified: { at: Date.UTC(2026, 8, 29, 0, 0, 1) },
        custom: { album: "summer" },
      },
      completion: "provider",
    },
  });
  expect(fake.observers()).toBe(0);
});

test("a Blob is handed to the SDK as it is, never read into memory first", async () => {
  const { fake, photos } = createPorter();
  const blob = new Blob(["jpeg bytes"], { type: "image/jpeg" });

  await photos.file("cat.jpg").write(source.blob(blob), { mode: "upsert" })
    .result;

  expect(fake.uploads[0]?.data).toBe(blob);
});

test("the task's snapshots are forwarded as progress after an unknown effect, and the task's end is the commit", async () => {
  const { reports, result } = runAttempt(
    [],
    source.bytes(new Uint8Array(600 * 1024)),
  );

  await result;

  expect(reports).toEqual([
    "stage:transferring",
    "effect:unknown",
    "progress:0/614400",
    "progress:262144/614400",
    "progress:614400/614400",
  ]);
});

test("cancelling a running upload cancels its task, unsubscribes and rejects with CANCELLED", async () => {
  const { fake, controller, result } = runAttempt(["hold"], photo());

  await flush();
  controller.abort();

  await expect(result).rejects.toMatchObject({ code: "CANCELLED" });
  expect(fake.calls).toContain("cancel:cat.jpg");
  expect(fake.observers()).toBe(0);
  expect(fake.read("cat.jpg")).toBeNull();
});

test("a transfer cancelled mid-upload ends cancelled with an unknown effect", async () => {
  const { fake, photos } = createPorter(["hold"]);
  const transfer = photos.file("cat.jpg").write(photo(), { mode: "upsert" });

  await flush();
  transfer.cancel();

  expect(await transfer.result).toMatchObject({
    status: "cancelled",
    effect: "unknown",
  });
  expect(fake.calls).toEqual([
    "ref:cat.jpg",
    "uploadBytesResumable:cat.jpg",
    "cancel:cat.jpg",
  ]);
});

const FAILURES: [string, PorterErrorCode, DestinationEffect][] = [
  ["storage/unauthorized", "UNAUTHORIZED", "none"],
  ["storage/unauthenticated", "UNAUTHORIZED", "none"],
  ["storage/unauthorized-app", "UNAUTHORIZED", "none"],
  ["storage/quota-exceeded", "QUOTA_EXCEEDED", "none"],
  ["storage/invalid-argument", "PROVIDER", "none"],
  ["storage/retry-limit-exceeded", "NETWORK", "unknown"],
  ["storage/canceled", "CANCELLED", "unknown"],
  ["storage/invalid-checksum", "PROVIDER", "unknown"],
  ["storage/server-file-wrong-size", "PROVIDER", "unknown"],
  ["storage/unknown", "PROVIDER", "unknown"],
  ["storage/object-not-found", "NOT_FOUND", "unknown"],
];

test.each(FAILURES)(
  "an upload failing with %s fails the write with %s and effect %s",
  async (code, expected, effect) => {
    const { fake, photos } = createPorter([{ code }]);

    const outcome = await photos
      .file("cat.jpg")
      .write(photo(), { mode: "upsert" }).result;

    expect(outcome).toMatchObject({
      status: "failed",
      effect,
      error: { code: expected, cause: { code, name: "FirebaseError" } },
    });
    expect(outcome.status === "failed" && outcome.error.message).not.toMatch(
      /Firebase|fake/,
    );
    expect(fake.observers()).toBe(0);
  },
);

test("a refusal that arrives after every byte was sent leaves the effect unknown, since the final chunk may be stored", async () => {
  const { fake, photos } = createPorter([
    { code: "storage/unauthorized", stored: true },
  ]);

  const outcome = await photos
    .file("big.bin")
    .write(source.bytes(new Uint8Array(300 * 1024)), { mode: "upsert" }).result;

  expect(outcome).toMatchObject({
    status: "failed",
    effect: "unknown",
    error: { code: "UNAUTHORIZED" },
  });
  expect(fake.read("big.bin")).toHaveLength(300 * 1024);
});

test("a refusal before any byte was sent leaves the effect none, however large the upload", async () => {
  const { photos } = createPorter([{ code: "storage/unauthorized" }]);

  expect(
    await photos
      .file("big.bin")
      .write(source.bytes(new Uint8Array(300 * 1024)), { mode: "upsert" })
      .result,
  ).toMatchObject({
    status: "failed",
    effect: "none",
    error: { code: "UNAUTHORIZED" },
  });
});

// A Blob whose prototype chain lacks this realm's Blob.prototype, as an iframe's Blob has.
const createForeignBlob = (text: string) => {
  const blob = new Blob([text], { type: "text/plain" });

  return Object.setPrototypeOf(
    blob,
    Object.create(
      Object.prototype,
      Object.getOwnPropertyDescriptors(Blob.prototype),
    ),
  );
};

test("a Blob from another realm, which the SDK would upload as the text undefined, is refused UNSUPPORTED before anything is sent", async () => {
  const { fake, photos } = createPorter();
  const foreign = createForeignBlob("hello world");

  expect(foreign instanceof Blob).toBe(false);
  expect(foreign.size).toBe(11);

  const outcome = await photos
    .file("foreign.txt")
    .write(source.blob(foreign), { mode: "upsert" }).result;

  expect(outcome).toMatchObject({
    status: "failed",
    effect: "none",
    error: { code: "UNSUPPORTED" },
  });
  expect(fake.uploads).toEqual([]);
  expect(fake.read("foreign.txt")).toBeNull();
});

test("Porter retries an upload the SDK gave up on with a new upload task", async () => {
  const fake = createFakeFirebaseStorage({
    answers: [{ code: "storage/retry-limit-exceeded" }, "commit"],
  });

  const porter = new Porter({
    storages: { photos: firebase({ sdk: fake.sdk, storage: fake.storage }) },
    retry: { attempts: 2, delay: { base: 0, maximum: 0 } },
  });

  const outcome = await porter
    .storage("photos")
    .file("cat.jpg")
    .write(photo(), { mode: "upsert" }).result;

  expect(outcome).toMatchObject({ status: "succeeded", attempt: 2 });
  expect(fake.uploads).toHaveLength(2);
});

test("stat answers the object's size, type, update time and custom metadata", async () => {
  const { fake, photos } = createPorter();

  fake.seed("cat.jpg", encoder.encode("jpeg"), {
    contentType: "image/jpeg",
    customMetadata: { album: "summer" },
  });

  expect(await photos.file("cat.jpg").stat()).toEqual({
    status: "found",
    metadata: {
      size: 4,
      contentType: "image/jpeg",
      modified: { at: Date.UTC(2026, 8, 29, 0, 0, 1) },
      custom: { album: "summer" },
    },
  });
});

test("a missing object stats, reads, removes and grants as missing", async () => {
  const { photos } = createPorter();
  const file = photos.file("absent.jpg");

  expect([
    await file.stat(),
    await file.bytes({ size: { maximum: 8 } }),
    await file.remove(),
    await file.access(),
  ]).toEqual([
    { status: "missing" },
    { status: "missing" },
    { status: "missing" },
    { status: "missing" },
  ]);
});

test("a refused request fails with UNAUTHORIZED instead of answering missing", async () => {
  const fake = createFakeFirebaseStorage({
    errors: {
      getMetadata: "storage/unauthorized",
      getBytes: "storage/unauthorized",
      deleteObject: "storage/unauthenticated",
      getDownloadURL: "storage/unauthorized",
    },
  });

  const porter = new Porter({
    storages: { photos: firebase({ sdk: fake.sdk, storage: fake.storage }) },
  });

  const file = porter.storage("photos").file("cat.jpg");

  const answers = [
    await file.stat(),
    await file.bytes({ size: { maximum: 8 } }),
    await file.remove(),
    await file.access(),
  ];

  expect(
    answers.map((answer) => answer.status === "failed" && answer.error.code),
  ).toEqual(["UNAUTHORIZED", "UNAUTHORIZED", "UNAUTHORIZED", "UNAUTHORIZED"]);
});

test("a read asks for one byte past its maximum and refuses a larger object", async () => {
  const { fake, photos } = createPorter();

  fake.seed("large.bin", new Uint8Array(64));

  expect(
    await photos.file("large.bin").bytes({ size: { maximum: 8 } }),
  ).toMatchObject({ status: "failed", error: { code: "SIZE_LIMIT" } });
  expect(fake.calls).toEqual(["ref:large.bin", "getBytes:large.bin:9"]);
});

test("a read of exactly its maximum answers every byte", async () => {
  const { fake, photos } = createPorter();

  fake.seed("exact.bin", encoder.encode("12345678"));

  expect(
    await photos.file("exact.bin").bytes({ size: { maximum: 8 } }),
  ).toEqual({ status: "found", value: encoder.encode("12345678") });
});

test("an empty object reads as no bytes although the SDK's ranged request for it is answered 416", async () => {
  const { fake, photos } = createPorter();

  fake.seed("empty.txt", new Uint8Array());

  expect(
    await photos.file("empty.txt").bytes({ size: { maximum: 8 } }),
  ).toEqual({ status: "found", value: new Uint8Array() });
  expect(await photos.file("empty.txt").text({ size: { maximum: 8 } })).toEqual(
    { status: "found", value: "" },
  );
  expect(fake.calls).toContain("getBytes:empty.txt:9");
});

test("a read that fails with storage/unknown and no 416 still fails PROVIDER", async () => {
  const fake = createFakeFirebaseStorage({
    errors: { getBytes: "storage/unknown" },
  });

  const porter = new Porter({
    storages: { photos: firebase({ sdk: fake.sdk, storage: fake.storage }) },
  });

  fake.seed("cat.jpg", encoder.encode("jpeg"));

  expect(
    await porter
      .storage("photos")
      .file("cat.jpg")
      .bytes({
        size: { maximum: 8 },
      }),
  ).toMatchObject({ status: "failed", error: { code: "PROVIDER" } });
});

test("a token provider that cannot reach the network fails stat with NETWORK", async () => {
  const fake = createFakeFirebaseStorage({
    errors: { getMetadata: "auth/network-request-failed" },
  });

  const porter = new Porter({
    storages: { photos: firebase({ sdk: fake.sdk, storage: fake.storage }) },
  });

  expect(await porter.storage("photos").file("cat.jpg").stat()).toMatchObject({
    status: "failed",
    error: { code: "NETWORK" },
  });
});

test("an object with no download token cannot be granted a URL, and access fails UNSUPPORTED", async () => {
  const fake = createFakeFirebaseStorage({
    errors: { getDownloadURL: "storage/no-download-url" },
  });

  const porter = new Porter({
    storages: { photos: firebase({ sdk: fake.sdk, storage: fake.storage }) },
  });

  fake.seed("cat.jpg", encoder.encode("jpeg"));

  expect(await porter.storage("photos").file("cat.jpg").access()).toMatchObject(
    { status: "failed", error: { code: "UNSUPPORTED" } },
  );
});

test("remove deletes the object", async () => {
  const { fake, photos } = createPorter();

  fake.seed("cat.jpg", encoder.encode("jpeg"));

  expect(await photos.file("cat.jpg").remove()).toEqual({ status: "removed" });
  expect(fake.read("cat.jpg")).toBeNull();
});

test("access answers the download URL, which does not expire", async () => {
  const { fake, photos } = createPorter();

  fake.seed("albums/cat.jpg", encoder.encode("jpeg"));

  expect(await photos.scope("albums").file("cat.jpg").access()).toMatchObject({
    status: "granted",
    uri: "https://firebasestorage.googleapis.com/v0/b/porter.appspot.com/o/albums%2Fcat.jpg?alt=media&token=fake",
    expires: null,
  });
});

test("an update time that does not parse is no modification time", async () => {
  const fake = createFakeFirebaseStorage();
  const storage = firebase({ sdk: fake.sdk, storage: fake.storage });

  fake.sdk.getMetadata = async () => ({ size: 1, updated: "" });

  expect(
    await storage.operations.stat("cat.jpg", {
      signal: new AbortController().signal,
      clock: createTestClock(),
    }),
  ).toEqual({ size: 1, contentType: null, modified: null, custom: {} });
});

test("an error Porter raised passes through unchanged", async () => {
  const fake = createFakeFirebaseStorage();
  const storage = firebase({ sdk: fake.sdk, storage: fake.storage });
  const refusal = new PorterError({ code: "RATE_LIMITED" });

  fake.sdk.getMetadata = async () => {
    throw refusal;
  };

  await expect(
    storage.operations.stat("cat.jpg", {
      signal: new AbortController().signal,
      clock: createTestClock(),
    }),
  ).rejects.toBe(refusal);
});

test("constructing the storage calls nothing on the SDK", () => {
  const fake = createFakeFirebaseStorage();

  firebase({ sdk: fake.sdk, storage: fake.storage });

  expect(fake.calls).toEqual([]);
});

test.each<[string, number, number, DestinationEffect]>([
  ["at once", 256 * 1024, 0, "none"],
  ["before the SDK sends anything again", 256 * 1024, 1_999, "none"],
  ["when the SDK may have sent it twice", 256 * 1024, 2_000, "unknown"],
  ["late, for a file that goes in chunks", 256 * 1024 + 1, 2_000, "none"],
])(
  "a refusal of a small file that comes %s keeps the effect true",
  async (_when, size, waited, effect) => {
    const fake = createFakeFirebaseStorage({
      answers: [{ code: "storage/unauthorized" }],
    });

    const clock = createTestClock();

    const transfer = new Porter({
      storages: { photos: firebase({ sdk: fake.sdk, storage: fake.storage }) },
      clock,
    })
      .storage("photos")
      .file("cat.jpg")
      .write(source.bytes(new Uint8Array(size)), { mode: "upsert" });

    transfer.state.subscribe(() => {
      if (transfer.state.get().effect === "unknown") {
        clock.advance(waited - clock.monotonic());
      }
    });

    expect(await transfer.result).toMatchObject({
      status: "failed",
      effect,
      error: { code: "UNAUTHORIZED" },
    });
  },
);
