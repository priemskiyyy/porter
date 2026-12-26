import { Porter, source } from "@priemskiyyy/porter";
import type { AttemptContext, DestinationEffect } from "@priemskiyyy/porter";
import { createTestClock } from "@priemskiyyy/porter/mock";
import { afterEach, expect, test, vi } from "vitest";

import { createFakeFirebaseStorageModule } from "src/fakeFirebaseStorageModule.fixture";
import { firebaseReactNative } from "src/firebaseReactNative";

const encoder = new TextEncoder();

const PHOTO = encoder.encode("jpeg!");

// Lets every queued promise continuation run.
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const createPorter = (
  options: Parameters<typeof createFakeFirebaseStorageModule>[0] = {},
) => {
  const fake = createFakeFirebaseStorageModule(options);
  const clock = createTestClock();

  const porter = new Porter({
    storages: {
      photos: firebaseReactNative({ sdk: fake.sdk, storage: fake.storage }),
    },
    retry: { attempts: 1 },
    clock,
  });

  return { fake, clock, photos: porter.storage("photos") };
};

// Runs one attempt directly, recording what it reported and when.
const runAttempt = (
  options: Parameters<typeof createFakeFirebaseStorageModule>[0] = {},
) => {
  const fake = createFakeFirebaseStorageModule(options);
  const controller = new AbortController();
  const reports: string[] = [];

  fake.seedFile("file:///picker/cat.jpg", PHOTO);

  const context: AttemptContext = {
    signal: controller.signal,
    clock: createTestClock(),
    stage: (stage) => reports.push(`stage:${stage}`),
    progress: (transferred, total) =>
      reports.push(`progress:${transferred}/${total}`),
    effect: (effect: DestinationEffect) =>
      reports.push(`effect:${effect}:${fake.observers()}`),
  };

  const running = firebaseReactNative({ sdk: fake.sdk, storage: fake.storage })
    .operations.write.createSession({
      key: "photos/cat.jpg",
      mode: "upsert",
      source: source.uri("file:///picker/cat.jpg"),
      metadata: { contentType: "image/jpeg", custom: {} },
    })
    .run(context);

  return { fake, controller, reports, running };
};

afterEach(() => {
  vi.unstubAllGlobals();
});

test("a file URI goes to putFile as given, so the SDK streams it from disk", async () => {
  const { fake, photos } = createPorter();

  fake.seedFile("file:///picker/cat%20photo.jpg", PHOTO);

  const outcome = await photos
    .file("cat.jpg")
    .write(source.uri("file:///picker/cat%20photo.jpg"), { mode: "upsert" })
    .result;

  expect(outcome).toMatchObject({ status: "succeeded", effect: "committed" });
  expect(fake.calls).toEqual([
    "ref:porter-fake.appspot.com/cat.jpg",
    "putFile:file:///picker/cat%20photo.jpg",
    "on:state_changed",
    "then",
    "unsubscribe",
  ]);
  expect(fake.object("cat.jpg")?.bytes).toEqual(PHOTO);
});

test("bytes go to uploadBytesResumable, and an absent content type is left out", async () => {
  const { fake, photos } = createPorter();

  await photos
    .scope("notes")
    .file("hello.bin")
    .write(source.bytes(encoder.encode("Hello")), { mode: "upsert" }).result;

  expect(fake.calls.slice(0, 2)).toEqual([
    "ref:porter-fake.appspot.com/notes/hello.bin",
    "uploadBytesResumable",
  ]);
  expect(fake.uploads).toEqual([
    {
      fullPath: "notes/hello.bin",
      filePath: null,
      metadata: { customMetadata: {} },
    },
  ]);
  expect(fake.object("notes/hello.bin")?.bytes).toEqual(
    encoder.encode("Hello"),
  );
});

test("progress is forwarded from the first event, with unknown reported before the task starts", async () => {
  const { reports, running, fake } = runAttempt();

  await running;

  expect(reports).toEqual([
    "stage:transferring",
    "effect:unknown:0",
    "progress:3/5",
    "progress:5/5",
  ]);
  expect(fake.observers()).toBe(0);
});

test("a total the SDK does not know yet is reported as null", async () => {
  const { reports, running } = runAttempt({ unknownSize: true });

  await running;

  expect(reports).toContain("progress:3/null");
});

test("metadata is passed to the SDK and the result is read from the final snapshot", async () => {
  const { fake, photos } = createPorter();

  fake.seedFile("file:///picker/cat.jpg", PHOTO);

  const outcome = await photos
    .file("cat.jpg")
    .write(
      source.uri("file:///picker/cat.jpg", { contentType: "image/jpeg" }),
      { mode: "upsert", metadata: { custom: { album: "summer" } } },
    ).result;

  expect(fake.uploads[0]?.metadata).toEqual({
    contentType: "image/jpeg",
    customMetadata: { album: "summer" },
  });
  expect(outcome).toMatchObject({
    status: "succeeded",
    result: {
      key: "cat.jpg",
      completion: "provider",
      metadata: {
        size: 5,
        contentType: "image/jpeg",
        modified: { at: Date.parse("2026-09-29T12:00:01Z") },
        custom: { album: "summer" },
      },
    },
  });
});

test("cancelling mid-upload cancels the task, ends cancelled with an unknown effect, and removes its observer", async () => {
  const { fake, photos } = createPorter({ pause: true });

  fake.seedFile("file:///picker/cat.jpg", PHOTO);

  const transfer = photos
    .file("cat.jpg")
    .write(source.uri("file:///picker/cat.jpg"), { mode: "upsert" });

  await fake.paused;
  transfer.cancel();

  expect(await transfer.result).toMatchObject({
    status: "cancelled",
    effect: "unknown",
  });

  await flush();

  expect(fake.calls.slice(2)).toEqual([
    "on:state_changed",
    "then",
    "cancel",
    "cancel",
    "unsubscribe",
  ]);
  expect(fake.observers()).toBe(0);
  expect(fake.object("cat.jpg")).toBeNull();
});

test("a write cancelled as it begins to transfer never creates the upload task", async () => {
  const { fake, photos } = createPorter();

  fake.seedFile("file:///picker/cat.jpg", PHOTO);

  const transfer = photos
    .file("cat.jpg")
    .write(source.uri("file:///picker/cat.jpg"), { mode: "upsert" });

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

test("a cancel the SDK drops before its native task registered is sent again on the next event", async () => {
  const { fake, controller, running } = runAttempt();

  controller.abort();

  await expect(running).rejects.toMatchObject({ code: "CANCELLED" });
  expect(fake.calls.slice(2)).toEqual([
    "on:state_changed",
    "then",
    "cancel",
    "cancel",
    "cancel",
    "unsubscribe",
  ]);
  expect(fake.object("photos/cat.jpg")).toBeNull();
});

test("a cancel the SDK drops is sent again on a timer until the native task registers, although no event follows", async () => {
  const { fake, clock, photos } = createPorter({ offline: true });

  fake.seedFile("file:///picker/cat.jpg", PHOTO);

  const transfer = photos
    .file("cat.jpg")
    .write(source.uri("file:///picker/cat.jpg"), { mode: "upsert" });

  await flush();
  transfer.cancel();

  expect(fake.calls.filter((call) => call === "cancel")).toHaveLength(1);

  clock.advance(100);

  expect(fake.calls.filter((call) => call === "cancel")).toHaveLength(2);

  fake.register();
  await flush();
  clock.advance(100);
  await flush();

  expect(fake.calls.filter((call) => call === "cancel")).toHaveLength(3);
  expect(fake.calls.at(-1)).toBe("unsubscribe");
  expect(fake.observers()).toBe(0);

  clock.advance(10_000);

  expect(fake.calls.filter((call) => call === "cancel")).toHaveLength(3);
});

test("a cancel that never finds a registered task is given up after a bounded number of tries", async () => {
  const { fake, clock, photos } = createPorter({ offline: true });

  fake.seedFile("file:///picker/cat.jpg", PHOTO);

  const transfer = photos
    .file("cat.jpg")
    .write(source.uri("file:///picker/cat.jpg"), { mode: "upsert" });

  await flush();
  transfer.cancel();
  clock.advance(60_000);

  expect(fake.calls.filter((call) => call === "cancel")).toHaveLength(51);
});

test("an empty file, whose size iOS leaves out of the object's metadata, writes and stats with size 0", async () => {
  const { fake, photos } = createPorter();

  fake.seedFile("file:///picker/empty.txt", new Uint8Array());

  const outcome = await photos
    .file("empty.txt")
    .write(source.uri("file:///picker/empty.txt"), { mode: "upsert" }).result;

  expect(fake.object("empty.txt")?.metadata).not.toHaveProperty("size");
  expect(outcome).toMatchObject({
    status: "succeeded",
    result: { metadata: { size: 0 } },
  });
  expect(await photos.file("empty.txt").stat()).toMatchObject({
    status: "found",
    metadata: { size: 0 },
  });
});

test("an Android content URI reaches native as the same string, although putFile decodes every path holding a %", async () => {
  const { fake, photos } = createPorter();

  const uri =
    "content://com.android.externalstorage.documents/document/primary%3ADownload%2Ffile.pdf";

  fake.seedFile(uri, PHOTO);

  const outcome = await photos
    .file("file.pdf")
    .write(source.uri(uri), { mode: "upsert" }).result;

  expect(outcome).toMatchObject({ status: "succeeded", effect: "committed" });
  expect(fake.uploads[0]?.filePath).toBe(
    "content://com.android.externalstorage.documents/document/primary%253ADownload%252Ffile.pdf",
  );
  expect(fake.object("file.pdf")?.bytes).toEqual(PHOTO);
});

test("a key the SDK would read as another bucket's URL is refused UNSUPPORTED by every operation, before any call", async () => {
  const { fake, photos } = createPorter();
  const key = "http%3A%2F%2Fh%2Fv0%2Fb%2Fother-bucket%2Fo%2Fsecret.txt";
  const file = photos.file(key);

  fake.seedFile("file:///picker/cat.jpg", PHOTO);

  const refused = { status: "failed", error: { code: "UNSUPPORTED" } };

  expect(
    await file.write(source.uri("file:///picker/cat.jpg"), { mode: "upsert" })
      .result,
  ).toMatchObject({ ...refused, effect: "none" });
  expect([
    await file.stat(),
    await file.remove(),
    await file.access(),
  ]).toMatchObject([refused, refused, refused]);
  expect(fake.uploads).toEqual([]);
  expect(fake.calls.filter((call) => !call.startsWith("ref:"))).toEqual([]);
});

test("a key with a stray % fails PROVIDER with effect none, and one with a valid escape is the object path unchanged", async () => {
  const { fake, photos } = createPorter();

  fake.seedFile("file:///picker/cat.jpg", PHOTO);

  expect(
    await photos
      .file("100%.jpg")
      .write(source.uri("file:///picker/cat.jpg"), { mode: "upsert" }).result,
  ).toMatchObject({
    status: "failed",
    effect: "none",
    error: { code: "PROVIDER", cause: { name: "URIError" } },
  });
  expect(fake.uploads).toEqual([]);

  expect(
    (
      await photos
        .file("100%25.jpg")
        .write(source.uri("file:///picker/cat.jpg"), { mode: "upsert" }).result
    ).status,
  ).toBe("succeeded");
  expect(fake.object("100%25.jpg")?.bytes).toEqual(PHOTO);
});

test("a missing local file fails with SOURCE_UNREADABLE and effect none, keeping the SDK error only as its cause", async () => {
  const { fake, photos } = createPorter();

  const outcome = await photos
    .file("cat.jpg")
    .write(source.uri("file:///picker/gone.jpg"), { mode: "upsert" }).result;

  expect(outcome).toMatchObject({
    status: "failed",
    effect: "none",
    error: {
      code: "SOURCE_UNREADABLE",
      message: "The source could not be read.",
      cause: { code: "storage/file-not-found" },
    },
  });
  expect(fake.observers()).toBe(0);
  expect(fake.object("cat.jpg")).toBeNull();
});

test("a refused write fails with its code and effect none", async () => {
  const refusals: Array<[string, string]> = [
    ["unauthorized", "UNAUTHORIZED"],
    ["unauthenticated", "UNAUTHORIZED"],
    ["quota-exceeded", "QUOTA_EXCEEDED"],
  ];

  for (const [native, code] of refusals) {
    const { fake, photos } = createPorter();

    fake.seedFile("file:///picker/cat.jpg", PHOTO);
    fake.fail(native);

    expect(
      await photos
        .file("cat.jpg")
        .write(source.uri("file:///picker/cat.jpg"), { mode: "upsert" }).result,
    ).toMatchObject({ status: "failed", effect: "none", error: { code } });
    expect(fake.observers()).toBe(0);
  }
});

test("a failure the provider may have acted on keeps effect unknown", async () => {
  const failures: Array<[string, string]> = [
    ["retry-limit-exceeded", "NETWORK"],
    ["cancelled", "CANCELLED"],
    ["non-matching-checksum", "PROVIDER"],
    ["unknown", "PROVIDER"],
  ];

  for (const [native, code] of failures) {
    const { fake, photos } = createPorter();

    fake.seedFile("file:///picker/cat.jpg", PHOTO);
    fake.fail(native);

    expect(
      await photos
        .file("cat.jpg")
        .write(source.uri("file:///picker/cat.jpg"), { mode: "upsert" }).result,
    ).toMatchObject({ status: "failed", effect: "unknown", error: { code } });
    expect(fake.observers()).toBe(0);
  }
});

test("stat reads the object's metadata, with iOS nulls as absent facts, and a missing object stats as missing", async () => {
  const { fake, photos } = createPorter();

  fake.seedObject("cat.jpg", PHOTO, {
    size: 5,
    contentType: null,
    updated: "2026-09-29T12:00:00.123Z",
    customMetadata: null,
  });

  expect(await photos.file("cat.jpg").stat()).toEqual({
    status: "found",
    metadata: {
      size: 5,
      contentType: null,
      modified: { at: Date.parse("2026-09-29T12:00:00.123Z") },
      custom: {},
    },
  });
  expect(await photos.file("absent.jpg").stat()).toEqual({
    status: "missing",
  });
});

test("remove deletes the object, and answers missing for an absent one", async () => {
  const { fake, photos } = createPorter();

  fake.seedObject("cat.jpg", PHOTO, { size: 5, updated: "" });

  expect(await photos.file("cat.jpg").remove()).toEqual({ status: "removed" });
  expect(fake.object("cat.jpg")).toBeNull();
  expect(await photos.file("cat.jpg").remove()).toEqual({ status: "missing" });
});

test("access answers the download URL with no expiry, and missing for an absent object", async () => {
  const { fake, photos } = createPorter();

  fake.seedObject("cat.jpg", PHOTO, { size: 5, updated: "" });

  expect(await photos.file("cat.jpg").access()).toMatchObject({
    status: "granted",
    uri: "https://firebasestorage.googleapis.com/v0/b/porter-fake.appspot.com/o/cat.jpg?alt=media&token=fake",
    expires: null,
  });
  expect(await photos.file("absent.jpg").access()).toEqual({
    status: "missing",
  });
});

test("any other failure fails stat, remove and access with its code", async () => {
  const { fake, photos } = createPorter();
  const file = photos.file("cat.jpg");

  fake.fail("unauthorized");
  expect(await file.stat()).toMatchObject({
    status: "failed",
    error: { code: "UNAUTHORIZED" },
  });

  fake.fail("retry-limit-exceeded");
  expect(await file.remove()).toMatchObject({
    status: "failed",
    error: { code: "NETWORK" },
  });

  fake.fail("bucket-not-found");
  expect(await file.access()).toMatchObject({
    status: "failed",
    error: { code: "PROVIDER" },
  });
});

test("constructing the storage calls the SDK nothing", () => {
  const fake = createFakeFirebaseStorageModule();

  firebaseReactNative({ sdk: fake.sdk, storage: fake.storage });

  expect(fake.calls).toEqual([]);
});

test("nothing Hermes lacks is needed, and the signal is read only through aborted and its listeners", async () => {
  for (const name of [
    "TextDecoder",
    "structuredClone",
    "crypto",
    "DOMException",
    "Blob",
    "FileReader",
    "fetch",
    "XMLHttpRequest",
  ]) {
    vi.stubGlobal(name, undefined);
  }

  const { photos, fake } = createPorter();

  fake.seedFile("file:///picker/cat.jpg", PHOTO);

  expect(
    await photos
      .file("cat.jpg")
      .write(source.uri("file:///picker/cat.jpg"), { mode: "upsert" }).result,
  ).toMatchObject({ status: "succeeded" });
  expect(await photos.file("cat.jpg").stat()).toMatchObject({
    status: "found",
  });
  expect(await photos.file("cat.jpg").access()).toMatchObject({
    status: "granted",
  });
  expect(await photos.file("cat.jpg").remove()).toEqual({ status: "removed" });

  const { controller, running } = runAttempt();

  Object.defineProperty(controller.signal, "reason", {
    get: () => {
      throw new Error("React Native's AbortSignal has no reason.");
    },
  });
  Object.defineProperty(controller.signal, "throwIfAborted", {
    value: undefined,
  });
  controller.abort();

  await expect(running).rejects.toMatchObject({ code: "CANCELLED" });
});
