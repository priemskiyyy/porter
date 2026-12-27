import { Porter, source } from "@priemskiyyy/porter";
import type {
  DestinationEffect,
  PorterClock,
  PorterErrorCode,
  Source,
  WriteMode,
} from "@priemskiyyy/porter";
import { createTestClock } from "@priemskiyyy/porter/mock";
import { amplify } from "src/amplify";
import {
  createFakeAmplifyStorage,
  createStorageError,
} from "src/fakeAmplifyStorage.fixture";
import type { FakeUploadAnswer } from "src/fakeAmplifyStorage.fixture";
import type { AmplifyOptions } from "src/types/AmplifyOptions";
import type { AmplifyStorageLike } from "src/types/AmplifyStorageLike";
import { afterEach, expect, test, vi } from "vitest";

afterEach(() => {
  vi.unstubAllGlobals();
});

const MIB = 1024 * 1024;

const encoder = new TextEncoder();

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const photo = () =>
  source.bytes(encoder.encode("jpeg bytes"), { contentType: "image/jpeg" });

// Three parts: 5 MiB, 5 MiB and 2 MiB.
const video = () =>
  source.bytes(new Uint8Array(12 * MIB), { contentType: "video/mp4" });

type Setup = {
  answers?: FakeUploadAnswer[];
  attempts?: number;
  options?: Omit<AmplifyOptions<AmplifyStorageLike>, "sdk">;
  fake?: ReturnType<typeof createFakeAmplifyStorage>;
  clock?: PorterClock;
};

const createPorter = ({
  answers = [],
  attempts = 1,
  options = {},
  fake = createFakeAmplifyStorage({ answers }),
  clock,
}: Setup = {}) => {
  const porter = new Porter({
    storages: { photos: amplify({ ...options, sdk: fake.sdk }) },
    retry: { attempts, delay: { base: 0, maximum: 0 } },
    ...(clock === undefined ? {} : { clock }),
  });

  return { fake, photos: porter.storage("photos") };
};

// Runs one attempt of a write session directly, recording every report it
// makes, since Porter publishes only the last effect and throttles progress.
const runAttempt = (
  answers: FakeUploadAnswer[],
  input: Source<"blob" | "bytes">,
  mode: WriteMode = "create",
) => {
  const fake = createFakeAmplifyStorage({ answers });
  const controller = new AbortController();
  const reports: string[] = [];

  const session = amplify({ sdk: fake.sdk }).operations.write.createSession({
    key: "clip.mp4",
    mode,
    source: input,
    metadata: { contentType: "video/mp4", custom: {} },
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

const operationContext = () => ({
  signal: new AbortController().signal,
  clock: createTestClock(),
});

test("a create uploads to the path with preventOverwrite, its content type and custom metadata, and answers what was stored", async () => {
  const { fake, photos } = createPorter({ options: { prefix: "media/" } });

  const outcome = await photos
    .scope("albums")
    .file("cat.jpg")
    .write(photo(), {
      mode: "create",
      metadata: { custom: { album: "summer" } },
    }).result;

  expect(fake.uploads).toEqual([
    {
      path: "media/albums/cat.jpg",
      data: encoder.encode("jpeg bytes"),
      options: {
        contentType: "image/jpeg",
        metadata: { album: "summer" },
        preventOverwrite: true,
        onProgress: expect.any(Function),
        porterWrite: expect.any(String),
      },
    },
  ]);
  expect(outcome).toMatchObject({
    status: "succeeded",
    effect: "committed",
    result: {
      key: "albums/cat.jpg",
      metadata: {
        size: 10,
        contentType: "image/jpeg",
        modified: null,
        custom: { album: "summer" },
      },
      completion: "provider",
    },
  });
  expect(fake.read("media/albums/cat.jpg")).toEqual(
    encoder.encode("jpeg bytes"),
  );
});

test("an upsert leaves preventOverwrite off and replaces an existing object", async () => {
  const { fake, photos } = createPorter();

  fake.seed("cat.jpg", encoder.encode("first"));

  const outcome = await photos
    .file("cat.jpg")
    .write(photo(), { mode: "upsert" }).result;

  expect(outcome.status).toBe("succeeded");
  expect(fake.uploads[0]?.options.preventOverwrite).toBe(false);
  expect(fake.read("cat.jpg")).toEqual(encoder.encode("jpeg bytes"));
});

test("a Blob is handed to uploadData as it is, and a write without a type answers the type Amplify chose", async () => {
  const { fake, photos } = createPorter();
  const blob = new Blob(["notes"]);

  const outcome = await photos
    .file("notes.bin")
    .write(source.blob(blob), { mode: "create" }).result;

  expect(fake.uploads[0]?.data).toBe(blob);
  expect(fake.uploads[0] && "contentType" in fake.uploads[0].options).toBe(
    false,
  );
  expect(outcome).toMatchObject({
    status: "succeeded",
    result: { metadata: { contentType: "application/octet-stream" } },
  });
});

test("a single PutObject reports an unknown effect before uploadData, its progress, then the commit", async () => {
  const { reports, result } = runAttempt([], photo());

  await result;

  expect(reports).toEqual([
    "stage:transferring",
    "effect:unknown",
    "progress:10/10",
  ]);
});

test("a multipart upload is unknown until its first part is under way, none while its parts go up, and unknown and finalizing again once the last byte is sent", async () => {
  const { reports, result } = runAttempt([], video());

  await result;

  expect(reports).toEqual([
    "stage:transferring",
    "effect:unknown",
    `progress:${5 * MIB}/${12 * MIB}`,
    "effect:none",
    `progress:${10 * MIB}/${12 * MIB}`,
    `progress:${12 * MIB}/${12 * MIB}`,
    "stage:finalizing",
    "effect:unknown",
  ]);
});

test("S3's refusal of an existing object fails a create with ALREADY_EXISTS, keeps the object, and leaves the effect unknown", async () => {
  const { fake, photos } = createPorter();

  fake.seed("cat.jpg", encoder.encode("first"));

  const outcome = await photos.file("cat.jpg").write(photo(), {
    mode: "create",
  }).result;

  expect(outcome).toMatchObject({
    status: "failed",
    effect: "unknown",
    error: { code: "ALREADY_EXISTS", cause: { name: "PreconditionFailed" } },
  });
  expect(fake.read("cat.jpg")).toEqual(encoder.encode("first"));
});

test("a multipart create over an existing object sends every part before S3 refuses it, and leaves the parts open", async () => {
  const { fake, photos } = createPorter();

  fake.seed("clip.mp4", encoder.encode("first"));

  const outcome = await photos.file("clip.mp4").write(video(), {
    mode: "create",
  }).result;

  expect(outcome).toMatchObject({
    status: "failed",
    effect: "unknown",
    error: { code: "ALREADY_EXISTS" },
  });
  expect(fake.calls).toEqual([
    "CreateMultipartUpload:clip.mp4",
    "UploadPart:clip.mp4:1",
    "UploadPart:clip.mp4:2",
    "UploadPart:clip.mp4:3",
    "CompleteMultipartUpload:clip.mp4",
  ]);
  expect(fake.read("clip.mp4")).toEqual(encoder.encode("first"));
  expect([fake.openUploads(), fake.cachedUploads()]).toEqual([1, 1]);
});

test("a multipart create whose parts all left before one failed is not retried, since the adapter cannot tell that S3 acknowledged them", async () => {
  const { fake, photos } = createPorter({
    answers: [{ error: createStorageError("ERR_NETWORK"), after: 1 }],
    attempts: 2,
  });

  const outcome = await photos.file("clip.mp4").write(video(), {
    mode: "create",
  }).result;

  expect(outcome).toMatchObject({
    status: "failed",
    attempt: 1,
    effect: "unknown",
    error: { code: "NETWORK" },
  });
  expect(fake.uploads).toHaveLength(1);
});

test("a multipart upsert whose part failed is retried, and the retry resumes the cached upload", async () => {
  const { fake, photos } = createPorter({
    answers: [{ error: createStorageError("ERR_NETWORK"), after: 1 }],
    attempts: 2,
  });

  const outcome = await photos.file("clip.mp4").write(video(), {
    mode: "upsert",
  }).result;

  const [first, retry] = fake.uploads.map(({ options }) => options.porterWrite);

  expect(outcome).toMatchObject({ status: "succeeded", attempt: 2 });
  expect([typeof first, retry]).toEqual(["string", first]);
  expect(fake.calls).toEqual([
    "CreateMultipartUpload:clip.mp4",
    "UploadPart:clip.mp4:1",
    "UploadPart:clip.mp4:2",
    "UploadPart:clip.mp4:3",
    "ListParts:clip.mp4",
    "UploadPart:clip.mp4:2",
    "CompleteMultipartUpload:clip.mp4",
  ]);
  expect(fake.read("clip.mp4")?.byteLength).toBe(12 * MIB);
  expect([fake.openUploads(), fake.cachedUploads()]).toEqual([0, 0]);
});

test("a multipart create whose part failed before the last byte left is retried, and the retry sends the parts S3 lacks", async () => {
  const { fake, photos } = createPorter({
    answers: [{ error: createStorageError("ERR_NETWORK"), after: 1 }],
    attempts: 2,
  });

  const outcome = await photos
    .file("big.bin")
    .write(source.bytes(new Uint8Array(30 * MIB)), { mode: "create" }).result;

  expect(outcome).toMatchObject({ status: "succeeded", attempt: 2 });
  expect(fake.calls.slice(fake.calls.indexOf("ListParts:big.bin"))).toEqual([
    "ListParts:big.bin",
    "UploadPart:big.bin:2",
    "UploadPart:big.bin:6",
    "CompleteMultipartUpload:big.bin",
  ]);
  expect(fake.read("big.bin")?.byteLength).toBe(30 * MIB);
});

test("the token that keeps a write's resumable upload its own is drawn from the clock's random, once per write, and every attempt sends the same one", async () => {
  let draws = 0;
  const base = createTestClock();

  const clock = {
    ...base,
    random: () => {
      draws += 1;

      return draws / 10;
    },
    setTimer: (callback: () => void, delay: number) => {
      const timer = setTimeout(callback, delay);

      return () => clearTimeout(timer);
    },
  };

  const { fake, photos } = createPorter({
    answers: [{ error: createStorageError("ERR_NETWORK") }, "commit"],
    attempts: 2,
    clock,
  });

  await photos.file("cat.jpg").write(photo(), { mode: "upsert" }).result;
  await photos.file("dog.jpg").write(photo(), { mode: "upsert" }).result;

  const [first, retry, other] = fake.uploads.map(
    ({ options }) => options.porterWrite,
  );

  expect([first, retry]).toEqual([(0.1).toString(36).slice(2), first]);
  expect(other).not.toBe(first);
});

test("two writes of equal size and type to one key never share parts, even after the first one's multipart upload failed", async () => {
  const { fake, photos } = createPorter({
    answers: [{ error: createStorageError("ERR_NETWORK"), after: 1 }],
  });

  const file = photos.file("clip.mp4");

  const write = (byte: number) =>
    file.write(
      source.bytes(new Uint8Array(12 * MIB).fill(byte), {
        contentType: "video/mp4",
      }),
      { mode: "create" },
    ).result;

  expect(await write(1)).toMatchObject({
    status: "failed",
    effect: "unknown",
    error: { code: "NETWORK" },
  });
  expect(await write(2)).toMatchObject({ status: "succeeded" });
  expect(fake.calls).toEqual([
    "CreateMultipartUpload:clip.mp4",
    "UploadPart:clip.mp4:1",
    "UploadPart:clip.mp4:2",
    "UploadPart:clip.mp4:3",
    "CreateMultipartUpload:clip.mp4",
    "UploadPart:clip.mp4:1",
    "UploadPart:clip.mp4:2",
    "UploadPart:clip.mp4:3",
    "CompleteMultipartUpload:clip.mp4",
  ]);

  const stored = fake.read("clip.mp4");

  expect([stored?.[0], stored?.[12 * MIB - 1]]).toEqual([2, 2]);
});

test("a single PutObject create that lost the network is not replayed, since the object may have been stored", async () => {
  const { fake, photos } = createPorter({
    answers: [{ error: createStorageError("ERR_NETWORK") }],
    attempts: 3,
  });

  const outcome = await photos.file("cat.jpg").write(photo(), {
    mode: "create",
  }).result;

  expect(outcome).toMatchObject({
    status: "failed",
    effect: "unknown",
    error: { code: "NETWORK" },
  });
  expect(fake.uploads).toHaveLength(1);
});

test("an upsert that lost the network is retried with a new task", async () => {
  const { fake, photos } = createPorter({
    answers: [{ error: createStorageError("ERR_NETWORK") }, "commit"],
    attempts: 2,
  });

  const outcome = await photos.file("cat.jpg").write(photo(), {
    mode: "upsert",
  }).result;

  expect(outcome).toMatchObject({ status: "succeeded", attempt: 2 });
  expect(fake.calls).toEqual(["PutObject:cat.jpg", "PutObject:cat.jpg"]);
});

test("cancelling a running PutObject cancels its task and ends cancelled with an unknown effect", async () => {
  const { fake, photos } = createPorter({ answers: [{ hold: true }] });
  const transfer = photos.file("cat.jpg").write(photo(), { mode: "create" });

  await flush();
  transfer.cancel();

  expect(await transfer.result).toMatchObject({
    status: "cancelled",
    effect: "unknown",
  });
  expect(fake.calls).toEqual(["PutObject:cat.jpg", "cancel:uploadData"]);
  expect(fake.read("cat.jpg")).toBeNull();
});

test("aborting a multipart attempt cancels its task, and Amplify aborts the upload and drops its cache entry", async () => {
  const { fake, controller, reports, result } = runAttempt(
    [{ hold: true, after: 1 }],
    video(),
  );

  await flush();
  controller.abort();

  await expect(result).rejects.toMatchObject({ code: "CANCELLED" });
  expect(reports.filter((report) => report.startsWith("effect:"))).toEqual([
    "effect:unknown",
    "effect:none",
  ]);
  expect(fake.calls).toEqual([
    "CreateMultipartUpload:clip.mp4",
    "UploadPart:clip.mp4:1",
    "cancel:uploadData",
    "AbortMultipartUpload:clip.mp4",
  ]);
  expect([fake.openUploads(), fake.cachedUploads()]).toEqual([0, 0]);
});

test("a multipart upload cancelled while its parts go up ends cancelled with no effect", async () => {
  const { fake, photos } = createPorter({
    answers: [{ hold: true, after: 1 }],
  });

  const transfer = photos.file("clip.mp4").write(video(), { mode: "create" });

  await flush();
  transfer.cancel();

  expect(await transfer.result).toMatchObject({
    status: "cancelled",
    effect: "none",
  });
  expect(fake.read("clip.mp4")).toBeNull();
});

test("a write cancelled as it begins to transfer calls uploadData nothing", async () => {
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
  expect(fake.uploads).toEqual([]);
});

test("a multipart write cancelled before the SDK can stop it may still be stored, so its effect is unknown", async () => {
  let cancel = () => {};

  const fake = createFakeAmplifyStorage({ onUpload: () => cancel() });
  const { photos } = createPorter({ fake });

  const transfer = photos.file("clip.mp4").write(video(), { mode: "create" });

  cancel = () => transfer.cancel();

  expect(await transfer.result).toMatchObject({
    status: "cancelled",
    effect: "unknown",
  });
  await flush();
  await flush();
  expect(fake.read("clip.mp4")).not.toBeNull();
});

const FAILURES: [string, number | null, PorterErrorCode, DestinationEffect][] =
  [
    ["AccessDenied", 403, "UNAUTHORIZED", "none"],
    ["NoSuchBucket", 404, "NOT_FOUND", "none"],
    ["ConditionalRequestConflict", 409, "UNAVAILABLE", "none"],
    ["RequestTimeout", 400, "NETWORK", "none"],
    ["ExpiredToken", 400, "UNAUTHORIZED", "none"],
    ["InvalidToken", 400, "UNAUTHORIZED", "none"],
    ["PreconditionFailed", 412, "ALREADY_EXISTS", "unknown"],
    ["InvalidArgument", 400, "PROVIDER", "none"],
    ["SlowDown", 503, "RATE_LIMITED", "unknown"],
    ["InternalError", 500, "UNAVAILABLE", "unknown"],
    ["ERR_NETWORK", null, "NETWORK", "unknown"],
    ["ERR_ABORTED", null, "NETWORK", "unknown"],
    ["NoCredentials", null, "UNAUTHORIZED", "none"],
    ["NetworkError", null, "NETWORK", "unknown"],
    ["InvalidStoragePathInput", null, "PROVIDER", "none"],
    ["NoAmplifyContextError", null, "PROVIDER", "none"],
    ["NotImplemented", 501, "UNSUPPORTED", "unknown"],
    ["EntityTooLarge", 400, "SIZE_LIMIT", "none"],
    ["MetadataTooLarge", 400, "SIZE_LIMIT", "none"],
    ["Error", null, "PROVIDER", "unknown"],
  ];

test.each(FAILURES)(
  "a PutObject failing with %s (%s) fails the write with %s and effect %s",
  async (name, status, code, effect) => {
    const error = createStorageError(name, status);
    const { photos } = createPorter({ answers: [{ error }] });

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
      "provider's own words",
    );
  },
);

test("a multipart upload refused on a part fails with no effect only if that happened before its last byte left, and on completion stays unknown", async () => {
  const early = createPorter({
    answers: [{ error: createStorageError("AccessDenied", 403), after: 1 }],
  });

  const late = createPorter({
    answers: [{ error: createStorageError("AccessDenied", 403), after: 1 }],
  });

  const completing = createPorter({
    answers: [{ error: createStorageError("AccessDenied", 403) }],
  });

  const write = (
    photos: ReturnType<typeof createPorter>["photos"],
    size: number,
  ) =>
    photos
      .file("clip.mp4")
      .write(source.bytes(new Uint8Array(size), { contentType: "video/mp4" }), {
        mode: "create",
      }).result;

  expect(await write(early.photos, 30 * MIB)).toMatchObject({
    status: "failed",
    effect: "none",
    error: { code: "UNAUTHORIZED" },
  });
  expect(await write(late.photos, 12 * MIB)).toMatchObject({
    status: "failed",
    effect: "unknown",
    error: { code: "UNAUTHORIZED" },
  });
  expect(await write(completing.photos, 12 * MIB)).toMatchObject({
    status: "failed",
    effect: "unknown",
    error: { code: "UNAUTHORIZED" },
  });
});

test("custom metadata that cannot be an HTTP header is refused UNSUPPORTED with no effect, before uploadData is called", async () => {
  const badNames = { "bad key": "x" };
  const badValues = { city: "東京" };
  const nonAscii = { city: "Zürich" };
  const control = { note: "line\nbreak" };
  const empty = { "": "x" };

  for (const custom of [badNames, badValues, nonAscii, control, empty]) {
    const { fake, photos } = createPorter();

    const outcome = await photos.file("cat.jpg").write(photo(), {
      mode: "create",
      metadata: { custom },
    }).result;

    expect(outcome).toMatchObject({
      status: "failed",
      effect: "none",
      error: { code: "UNSUPPORTED" },
    });
    expect(fake.invocations()).toBe(0);
  }
});

test("metadata that is a legal HTTP token name with an ASCII value is sent as it is", async () => {
  const { fake, photos } = createPorter();
  const custom = { Album: "summer trip", "x-y_z.1": "~!#$%&'*+.^_`|-" };

  const outcome = await photos.file("cat.jpg").write(photo(), {
    mode: "create",
    metadata: { custom },
  }).result;

  expect(outcome.status).toBe("succeeded");
  expect(fake.uploads[0]?.options.metadata).toEqual(custom);
});

test("a prefix of the identity is left for Amplify to resolve with the session's identity", async () => {
  const { fake, photos } = createPorter({
    options: { prefix: ({ identityId }) => `private/${identityId}/` },
  });

  const file = photos.file("cat.jpg");

  await file.write(photo(), { mode: "create" }).result;

  expect(typeof fake.uploads[0]?.path).toBe("function");
  expect(await file.stat()).toMatchObject({ status: "found" });
  expect(fake.requests.map(({ path }) => path)).toEqual([
    "private/eu-central-1:ada/cat.jpg",
    "private/eu-central-1:ada/cat.jpg",
  ]);
});

test("a prefix of the identity without one fails the write with UNAUTHORIZED and no effect", async () => {
  const { photos } = createPorter({
    fake: createFakeAmplifyStorage({ identityId: null }),
    options: { prefix: ({ identityId }) => `private/${identityId}/` },
  });

  expect(
    await photos.file("cat.jpg").write(photo(), { mode: "create" }).result,
  ).toMatchObject({
    status: "failed",
    effect: "none",
    error: { code: "UNAUTHORIZED", cause: { name: "NoIdentityId" } },
  });
});

test("the bucket reaches every call", async () => {
  const bucket = { bucketName: "photos-1a2b3c", region: "eu-central-1" };
  const { fake, photos } = createPorter({ options: { bucket } });
  const file = photos.file("cat.jpg");

  await file.write(photo(), { mode: "create" }).result;
  await file.stat();
  await file.bytes({ size: { maximum: 64 } });
  await file.access();

  expect(fake.requests.map((request) => request.bucket)).toEqual([
    bucket,
    bucket,
    bucket,
    bucket,
  ]);
});

test("stat answers the object's size, type, modification time and custom metadata, with S3's lowercase keys", async () => {
  const { fake, photos } = createPorter();

  fake.seed("cat.jpg", encoder.encode("jpeg"), {
    contentType: "image/jpeg",
    metadata: { Album: "summer" },
  });

  expect(await photos.file("cat.jpg").stat()).toEqual({
    status: "found",
    metadata: {
      size: 4,
      contentType: "image/jpeg",
      modified: { at: Date.UTC(2026, 8, 29) },
      custom: { album: "summer" },
    },
  });
});

test("a missing object stats, reads and grants as missing", async () => {
  const { photos } = createPorter();
  const file = photos.file("absent.jpg");

  expect([
    await file.stat(),
    await file.bytes({ size: { maximum: 8 } }),
    await file.access(),
  ]).toEqual([
    { status: "missing" },
    { status: "missing" },
    { status: "missing" },
  ]);
});

test("a refused request fails stat, read and access with UNAUTHORIZED instead of answering missing", async () => {
  const { photos } = createPorter({
    fake: createFakeAmplifyStorage({
      errors: {
        getProperties: createStorageError("403", 403),
        downloadData: createStorageError("AccessDenied", 403),
        getUrl: createStorageError("NoCredentials"),
      },
    }),
  });

  const file = photos.file("cat.jpg");

  const answers = [
    await file.stat(),
    await file.bytes({ size: { maximum: 8 } }),
    await file.access(),
  ];

  expect(
    answers.map((answer) => answer.status === "failed" && answer.error.code),
  ).toEqual(["UNAUTHORIZED", "UNAUTHORIZED", "UNAUTHORIZED"]);
});

test("a read asks for one byte past its maximum and refuses a larger object", async () => {
  const { fake, photos } = createPorter();

  fake.seed("large.bin", new Uint8Array(64));

  expect(
    await photos.file("large.bin").bytes({ size: { maximum: 8 } }),
  ).toMatchObject({ status: "failed", error: { code: "SIZE_LIMIT" } });
  expect(fake.calls).toEqual(["downloadData:large.bin:0-8"]);
});

test("a read of exactly its maximum answers every byte, and an empty object reads as no bytes", async () => {
  const { fake, photos } = createPorter();

  fake.seed("exact.bin", encoder.encode("12345678"));
  fake.seed("empty.bin", new Uint8Array());

  expect(
    await photos.file("exact.bin").bytes({ size: { maximum: 8 } }),
  ).toEqual({ status: "found", value: encoder.encode("12345678") });
  expect(
    await photos.file("empty.bin").bytes({ size: { maximum: 8 } }),
  ).toEqual({ status: "found", value: new Uint8Array() });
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

  const { fake, photos } = createPorter({
    fake: createFakeAmplifyStorage({ reactNative: true }),
  });

  fake.seed("note.txt", encoder.encode("Hello"));

  expect(
    await photos.file("note.txt").bytes({ size: { maximum: 64 } }),
  ).toEqual({ status: "found", value: encoder.encode("Hello") });
});

test("a read whose signal aborts cancels its download task", async () => {
  const { fake, photos } = createPorter();
  const controller = new AbortController();

  fake.seed("cat.jpg", encoder.encode("jpeg"));

  const answer = photos
    .file("cat.jpg")
    .bytes({ size: { maximum: 8 }, signal: controller.signal });

  controller.abort();

  expect(await answer).toMatchObject({
    status: "failed",
    error: { code: "CANCELLED" },
  });

  await flush();

  expect(fake.calls).toEqual(["cancel:downloadData"]);
});

test("a read leaves no abort listener behind once its download answered", async () => {
  const fake = createFakeAmplifyStorage();
  const controller = new AbortController();

  fake.seed("cat.jpg", encoder.encode("jpeg"));

  await amplify({ sdk: fake.sdk }).operations.read("cat.jpg", {
    signal: controller.signal,
    clock: createTestClock(),
    size: { maximum: 8 },
  });
  controller.abort();

  expect(fake.calls).toEqual(["downloadData:cat.jpg:0-8"]);
});

test("access signs a URL for the configured seconds, checking the object exists, and expires when Amplify says", async () => {
  const { fake, photos } = createPorter({
    options: { access: { expiresIn: 600 } },
  });

  fake.seed("cat.jpg", encoder.encode("jpeg"));

  expect(await photos.file("cat.jpg").access()).toMatchObject({
    status: "granted",
    uri: "https://photos.s3.eu-central-1.amazonaws.com/cat.jpg?X-Amz-Expires=600",
    expires: { at: fake.signedAt + 600_000 },
  });
  expect(fake.calls).toEqual(["getUrl:cat.jpg:600"]);
});

test("access signs for Amplify's default 900 seconds when none are configured", async () => {
  const { fake, photos } = createPorter();

  fake.seed("cat.jpg", encoder.encode("jpeg"));
  await photos.file("cat.jpg").access();

  expect(fake.calls).toEqual(["getUrl:cat.jpg:900"]);
});

test("a URL lifetime getUrl cannot sign, or a prefix with a leading slash, is refused when the storage is created", () => {
  const { sdk } = createFakeAmplifyStorage();

  for (const expiresIn of [0, 1.5, 604_801]) {
    expect(() => amplify({ sdk, access: { expiresIn } })).toThrow(
      expect.objectContaining({ code: "INVALID_CONFIGURATION" }),
    );
  }

  expect(() => amplify({ sdk, prefix: "/media/" })).toThrow(
    expect.objectContaining({ code: "INVALID_CONFIGURATION" }),
  );
  expect(amplify({ sdk, access: { expiresIn: 604_800 } }).name).toBe("amplify");
});

test("an update time that does not parse is no modification time", async () => {
  const fake = createFakeAmplifyStorage();
  const storage = amplify({ sdk: fake.sdk });

  fake.sdk.getProperties = async () => ({
    size: 1,
    lastModified: new Date(""),
  });

  expect(await storage.operations.stat("cat.jpg", operationContext())).toEqual({
    size: 1,
    contentType: null,
    modified: null,
    custom: {},
  });
});

test("the storage offers no remove, since Amplify's remove deletes a folder when the key is also one", () => {
  const { sdk } = createFakeAmplifyStorage();

  expect(Object.keys(amplify({ sdk }).operations)).toEqual([
    "write",
    "stat",
    "read",
    "access",
  ]);
});

test("constructing the storage and a file reference calls Amplify nothing", async () => {
  const { fake, photos } = createPorter({
    options: { prefix: ({ identityId }) => `private/${identityId}/` },
  });

  photos.scope("albums").file("cat.jpg");
  await flush();

  expect([fake.invocations(), fake.calls, fake.requests]).toEqual([0, [], []]);
});

// The fetch handler of Node, server rendering and bundles without the `browser`
// field reports no progress of a multipart upload: s3TransferHandler/fetch.ts.
// What it stored it then heads, which a rule without s3:GetObject refuses.
test.each<[string, number, DestinationEffect]>([
  ["403", 403, "unknown"],
  ["NotFound", 404, "unknown"],
  ["NoSuchUpload", 404, "unknown"],
  ["AccessDenied", 403, "none"],
])(
  "a multipart upload without progress events that ends with %s after S3 may have assembled it keeps the effect true",
  async (name, status, effect) => {
    const fake = createFakeAmplifyStorage();

    const uploadData: AmplifyStorageLike["uploadData"] = (input) => {
      const task = fake.sdk.uploadData({
        ...input,
        options: { ...input.options, onProgress: () => {} },
      });

      return {
        cancel: task.cancel,
        result: task.result.then(() => {
          throw createStorageError(name, status);
        }),
      };
    };

    const outcome = await new Porter({
      storages: { photos: amplify({ sdk: { ...fake.sdk, uploadData } }) },
    })
      .storage("photos")
      .file("clip.mp4")
      .write(video(), { mode: "create" }).result;

    expect(outcome).toMatchObject({ status: "failed", effect });
  },
);

test("a multipart upload that reported its parts and fails before the last one stored nothing, whatever its error is named", async () => {
  const { photos } = createPorter({
    answers: [{ error: createStorageError("403", 403), after: 1 }],
  });

  expect(
    await photos
      .file("big.bin")
      .write(source.bytes(new Uint8Array(30 * MIB)), { mode: "create" }).result,
  ).toMatchObject({ status: "failed", effect: "none" });
});

test("a single PutObject without progress events that is refused stored nothing, whatever its error is named", async () => {
  const fake = createFakeAmplifyStorage({
    answers: [{ error: createStorageError("403", 403) }],
  });

  const outcome = await new Porter({
    storages: {
      photos: amplify({
        sdk: {
          ...fake.sdk,
          uploadData: (input) =>
            fake.sdk.uploadData({
              ...input,
              options: { ...input.options, onProgress: () => {} },
            }),
        },
      }),
    },
  })
    .storage("photos")
    .file("cat.jpg")
    .write(photo(), { mode: "create" }).result;

  expect(outcome).toMatchObject({ status: "failed", effect: "none" });
});
