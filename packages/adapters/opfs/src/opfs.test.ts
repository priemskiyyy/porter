import { Porter, source } from "@priemskiyyy/porter";
import type { PorterDiagnostics } from "@priemskiyyy/porter";
import { createFakeStorageManager } from "src/fakeStorageManager.fixture";
import { opfs } from "src/opfs";
import type { FileSystemDirectoryHandleLike } from "src/types/FileSystemDirectoryHandleLike";
import type { StorageManagerLike } from "src/types/StorageManagerLike";
import { expect, test } from "vitest";

const encoder = new TextEncoder();

const createPorter = (fake = createFakeStorageManager()) => {
  const porter = new Porter({
    storages: { drafts: opfs({ sdk: fake.sdk }) },
  });

  return { fake, porter, drafts: porter.storage("drafts") };
};

// Settles once no attempt runs, so a cancelled one has finished its cleanup.
const waitForIdle = (diagnostics: PorterDiagnostics) =>
  new Promise<void>((resolve) => {
    const check = () => {
      if (diagnostics.get().queue.running > 0) {
        return;
      }

      stop();
      resolve();
    };

    const stop = diagnostics.subscribe(check);

    check();
  });

// A Blob whose stream hands over these chunks, and which cannot be read whole.
const createChunkedBlob = (chunks: string[]) => {
  const blob = new Blob(chunks);

  Object.defineProperty(blob, "arrayBuffer", { value: undefined });
  Object.defineProperty(blob, "stream", {
    value: () =>
      new ReadableStream<Uint8Array>({
        start: (controller) => {
          for (const chunk of chunks) {
            controller.enqueue(encoder.encode(chunk));
          }

          controller.close();
        },
      }),
  });

  return blob;
};

const getWritableCalls = (calls: string[]) =>
  calls.filter((call) => /^(write|close|abort):/.test(call));

test("bytes are written through a writable that commits when it closes", async () => {
  const { fake, drafts } = createPorter();

  const outcome = await drafts
    .file("note.txt")
    .write(source.bytes(encoder.encode("Hello")), { mode: "upsert" }).result;

  expect(outcome).toMatchObject({
    status: "succeeded",
    effect: "committed",
    progress: { transferred: 5, total: 5 },
    result: { metadata: { size: 5, contentType: "text/plain", custom: {} } },
  });
  expect(fake.read("porter/note.txt")).toEqual(encoder.encode("Hello"));
  expect(getWritableCalls(fake.calls)).toEqual([
    "write:porter/note.txt:5",
    "close:porter/note.txt",
  ]);
});

test("a Blob is streamed chunk by chunk, never loaded whole", async () => {
  const { fake, drafts } = createPorter();

  const outcome = await drafts
    .file("note.txt")
    .write(source.blob(createChunkedBlob(["Hel", "lo ", "world"])), {
      mode: "upsert",
    }).result;

  expect(outcome).toMatchObject({
    status: "succeeded",
    progress: { transferred: 11, total: 11 },
  });
  expect(fake.read("porter/note.txt")).toEqual(encoder.encode("Hello world"));
  expect(getWritableCalls(fake.calls)).toEqual([
    "write:porter/note.txt:3",
    "write:porter/note.txt:3",
    "write:porter/note.txt:5",
    "close:porter/note.txt",
  ]);
});

test("a nested key creates its folders", async () => {
  const { fake, drafts } = createPorter();

  await drafts
    .scope("albums", "summer")
    .file("cat.jpg")
    .write(source.bytes(encoder.encode("c")), { mode: "upsert" }).result;

  expect(fake.read("porter/albums/summer/cat.jpg")).toEqual(
    encoder.encode("c"),
  );
});

test("upsert replaces the whole file, keeping nothing of a longer old one", async () => {
  const { fake, drafts } = createPorter();

  fake.seed("porter/note.txt", encoder.encode("Hello world"));

  await drafts
    .file("note.txt")
    .write(source.bytes(encoder.encode("Hi")), { mode: "upsert" }).result;

  expect(fake.read("porter/note.txt")).toEqual(encoder.encode("Hi"));
});

test("a write cancelled mid-write discards its writable, keeps the old file and reports no effect", async () => {
  const { fake, porter, drafts } = createPorter();

  fake.seed("porter/note.txt", encoder.encode("old"));

  const transfer = drafts
    .file("note.txt")
    .write(source.blob(createChunkedBlob(["new ", "draft"])), {
      mode: "upsert",
    });

  transfer.state.subscribe(() => {
    if (transfer.state.get().progress.transferred > 0) {
      transfer.cancel();
    }
  });

  expect(await transfer.result).toMatchObject({
    status: "cancelled",
    effect: "none",
  });
  await waitForIdle(porter.diagnostics);
  expect(getWritableCalls(fake.calls)).toEqual([
    "write:porter/note.txt:4",
    "abort:porter/note.txt",
  ]);
  expect(fake.read("porter/note.txt")).toEqual(encoder.encode("old"));
});

test("bytes cancelled once their writable opened are discarded, never closed", async () => {
  const { fake, porter, drafts } = createPorter();

  fake.seed("porter/note.txt", encoder.encode("old"));

  const transfer = drafts
    .file("note.txt")
    .write(source.bytes(encoder.encode("new")), { mode: "upsert" });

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
  await waitForIdle(porter.diagnostics);
  expect(getWritableCalls(fake.calls)).toEqual([
    "write:porter/note.txt:3",
    "abort:porter/note.txt",
  ]);
  expect(fake.read("porter/note.txt")).toEqual(encoder.encode("old"));
});

test("a write cancelled while its writable closes reports an unknown effect, and the close still commits", async () => {
  const { fake, porter, drafts } = createPorter();

  fake.seed("porter/note.txt", encoder.encode("old"));

  const transfer = drafts
    .file("note.txt")
    .write(source.bytes(encoder.encode("new")), { mode: "upsert" });

  transfer.state.subscribe(() => {
    if (transfer.state.get().effect === "unknown") {
      transfer.cancel();
    }
  });

  expect(await transfer.result).toMatchObject({
    status: "cancelled",
    effect: "unknown",
  });
  await waitForIdle(porter.diagnostics);
  expect(fake.read("porter/note.txt")).toEqual(encoder.encode("new"));
});

test("a first write cancelled mid-write reports an unknown effect, since creating its handle left an empty file", async () => {
  const { fake, porter, drafts } = createPorter();

  const transfer = drafts
    .file("note.txt")
    .write(source.blob(createChunkedBlob(["new ", "draft"])), {
      mode: "upsert",
    });

  transfer.state.subscribe(() => {
    if (transfer.state.get().progress.transferred > 0) {
      transfer.cancel();
    }
  });

  expect(await transfer.result).toMatchObject({
    status: "cancelled",
    effect: "unknown",
  });
  await waitForIdle(porter.diagnostics);
  expect(getWritableCalls(fake.calls)).toEqual([
    "write:porter/note.txt:4",
    "abort:porter/note.txt",
  ]);
  expect(fake.read("porter/note.txt")).toEqual(new Uint8Array(0));
});

test("a Blob that cannot be read fails with SOURCE_UNREADABLE and discards its writable", async () => {
  const { fake, drafts } = createPorter();
  const blob = new Blob(["?"]);

  fake.seed("porter/note.txt", encoder.encode("old"));
  Object.defineProperty(blob, "stream", {
    value: () =>
      new ReadableStream({
        start: (controller) => controller.error(new Error("gone")),
      }),
  });

  expect(
    await drafts.file("note.txt").write(source.blob(blob), { mode: "upsert" })
      .result,
  ).toMatchObject({
    status: "failed",
    effect: "none",
    error: { code: "SOURCE_UNREADABLE" },
  });
  expect(getWritableCalls(fake.calls)).toEqual(["abort:porter/note.txt"]);
  expect(fake.read("porter/note.txt")).toEqual(encoder.encode("old"));
});

test("a key that names a folder is refused before anything is created, and the folder's files survive", async () => {
  const { fake, drafts } = createPorter();

  fake.seed("porter/photos/a.jpg", encoder.encode("a"));

  expect(
    await drafts
      .file("photos")
      .write(source.bytes(encoder.encode("x")), { mode: "upsert" }).result,
  ).toMatchObject({
    status: "failed",
    effect: "none",
    error: {
      code: "ALREADY_EXISTS",
      message: "A folder already exists at this key.",
    },
  });
  expect(fake.calls.some((call) => call.startsWith("createWritable:"))).toBe(
    false,
  );
  expect(fake.read("porter/photos/a.jpg")).toEqual(encoder.encode("a"));
});

test("a key whose folder is a file is refused with ALREADY_EXISTS", async () => {
  const { fake, drafts } = createPorter();

  fake.seed("porter/notes", encoder.encode("a file"));

  expect(
    await drafts
      .scope("notes")
      .file("today.txt")
      .write(source.bytes(encoder.encode("x")), { mode: "upsert" }).result,
  ).toMatchObject({
    status: "failed",
    effect: "none",
    error: { code: "ALREADY_EXISTS" },
  });
  expect(fake.read("porter/notes")).toEqual(encoder.encode("a file"));
});

test("a key that names a folder answers missing to every other operation, and remove keeps the folder", async () => {
  const { fake, drafts } = createPorter();
  const folder = drafts.file("photos");

  fake.seed("porter/photos/a.jpg", encoder.encode("a"));

  expect(await folder.stat()).toEqual({ status: "missing" });
  expect(await folder.bytes({ size: { maximum: 8 } })).toEqual({
    status: "missing",
  });
  expect(await folder.access()).toEqual({ status: "missing" });
  expect(await folder.remove()).toEqual({ status: "missing" });
  expect(fake.read("porter/photos/a.jpg")).toEqual(encoder.encode("a"));
});

test("a key under a missing folder answers missing, not an error", async () => {
  const { drafts } = createPorter();
  const file = drafts.scope("nowhere").file("note.txt");

  expect(await file.stat()).toEqual({ status: "missing" });
  expect(await file.bytes({ size: { maximum: 8 } })).toEqual({
    status: "missing",
  });
  expect(await file.access()).toEqual({ status: "missing" });
  expect(await file.remove()).toEqual({ status: "missing" });
});

test("stat reports the size, the time and the browser's type, and no custom metadata", async () => {
  const { drafts } = createPorter();

  const outcome = await drafts
    .file("note.txt")
    .write(source.bytes(encoder.encode("Hello"), { contentType: "text/x" }), {
      mode: "upsert",
      metadata: { custom: { owner: "ada" } },
    }).result;

  expect(outcome.status).toBe("succeeded");
  expect(await drafts.file("note.txt").stat()).toEqual({
    status: "found",
    metadata: {
      size: 5,
      contentType: "text/plain",
      modified: { at: 1_002 },
      custom: {},
    },
  });
});

test("a file the browser has no type for stats with a null content type", async () => {
  const { fake, drafts } = createPorter();

  fake.seed("porter/data", new Uint8Array(3));

  expect(await drafts.file("data").stat()).toMatchObject({
    status: "found",
    metadata: { size: 3, contentType: null },
  });
});

test("a read answers the file's bytes", async () => {
  const { fake, drafts } = createPorter();

  fake.seed("porter/note.txt", encoder.encode("Hello"));

  expect(await drafts.file("note.txt").text({ size: { maximum: 5 } })).toEqual({
    status: "found",
    value: "Hello",
  });
});

test("a read over its maximum is refused from the size, before the bytes are read", async () => {
  const { fake, drafts } = createPorter();

  fake.seed("porter/large.bin", new Uint8Array(64));

  expect(
    await drafts.file("large.bin").bytes({ size: { maximum: 8 } }),
  ).toMatchObject({
    status: "failed",
    error: { code: "SIZE_LIMIT" },
  });
  expect(fake.calls.some((call) => call.startsWith("read:"))).toBe(false);
});

test("remove deletes the file, and a second remove answers missing", async () => {
  const { fake, drafts } = createPorter();

  fake.seed("porter/note.txt", encoder.encode("a"));

  expect(await drafts.file("note.txt").remove()).toEqual({
    status: "removed",
  });
  expect(fake.read("porter/note.txt")).toBe(null);
  expect(await drafts.file("note.txt").remove()).toEqual({
    status: "missing",
  });
});

test("access grants an object URL of the file that release revokes", async () => {
  const { fake, drafts } = createPorter();

  fake.seed("porter/note.txt", encoder.encode("abc"));

  const answer = await drafts.file("note.txt").access();

  expect(answer).toMatchObject({ status: "granted", expires: null });

  if (answer.status !== "granted") {
    return;
  }

  expect(answer.uri.startsWith("blob:")).toBe(true);
  expect(await (await fetch(answer.uri)).text()).toBe("abc");

  answer.release();

  await expect(fetch(answer.uri)).rejects.toThrow();
});

test("constructing the storage calls nothing, and the first operation opens the root", async () => {
  const fake = createFakeStorageManager();
  const { drafts } = createPorter(fake);

  opfs({ sdk: fake.sdk });

  expect(fake.calls).toEqual([]);

  await drafts.file("note.txt").stat();

  // Twice, since a missing folder is looked for once more.
  expect(fake.calls).toEqual([
    "getDirectory",
    "getDirectoryHandle:porter",
    "getDirectory",
    "getDirectoryHandle:porter",
  ]);
});

test("the directory option names the folder the storage owns", async () => {
  const fake = createFakeStorageManager();

  const porter = new Porter({
    storages: { notes: opfs({ sdk: fake.sdk, directory: "notes" }) },
  });

  await porter
    .storage("notes")
    .file("a.txt")
    .write(source.bytes(encoder.encode("a")), { mode: "upsert" }).result;

  expect(fake.read("notes/a.txt")).toEqual(encoder.encode("a"));
});

test("a write past the quota fails with QUOTA_EXCEEDED, never closes its writable and keeps the old file", async () => {
  const { fake, drafts } = createPorter(createFakeStorageManager({ quota: 4 }));

  fake.seed("porter/note.txt", encoder.encode("old"));

  const outcome = await drafts
    .file("note.txt")
    .write(source.bytes(encoder.encode("too long")), { mode: "upsert" }).result;

  expect(outcome).toMatchObject({
    status: "failed",
    effect: "none",
    error: { code: "QUOTA_EXCEEDED", message: "The storage is full." },
  });
  expect(outcome.status === "failed" && outcome.error.cause).toMatchObject({
    name: "QuotaExceededError",
  });
  // The refused write errored the stream, so aborting it calls no sink.
  expect(getWritableCalls(fake.calls)).toEqual(["write:porter/note.txt:8"]);
  expect(fake.read("porter/note.txt")).toEqual(encoder.encode("old"));
});

test("a browser that withholds storage answers UNSUPPORTED, which is never retried", async () => {
  for (const refuse of ["SecurityError", "NotAllowedError"]) {
    const { fake, drafts } = createPorter(createFakeStorageManager({ refuse }));

    expect(await drafts.file("note.txt").stat()).toMatchObject({
      status: "failed",
      error: { code: "UNSUPPORTED" },
    });
    expect(
      await drafts
        .file("note.txt")
        .write(source.bytes(encoder.encode("a")), { mode: "upsert" }).result,
    ).toMatchObject({
      status: "failed",
      effect: "none",
      attempt: 1,
      error: { code: "UNSUPPORTED" },
    });
    expect(fake.calls).toEqual(["getDirectory", "getDirectory"]);
  }
});

test("a file the app's own sync access handle holds cannot be removed: UNAVAILABLE, which a later attempt can get past, and the file stays", async () => {
  const { fake, drafts } = createPorter(
    createFakeStorageManager({ lock: "NoModificationAllowedError" }),
  );

  fake.seed("porter/note.txt", encoder.encode("kept"));

  expect(await drafts.file("note.txt").remove()).toMatchObject({
    status: "failed",
    error: { code: "UNAVAILABLE" },
  });
  expect(fake.read("porter/note.txt")).toEqual(encoder.encode("kept"));
});

// A root whose every file lookup rejects with this DOMException name.
const createLookupFailure = (name: string): StorageManagerLike => {
  const folder: FileSystemDirectoryHandleLike = {
    getDirectoryHandle: async () => folder,
    getFileHandle: async () => {
      throw new DOMException("The browser's own text.", name);
    },
    removeEntry: async () => {},
  };

  return { getDirectory: async () => folder };
};

test("any other DOMException is PROVIDER, with the exception as its cause and none of its text", async () => {
  const porter = new Porter({
    storages: { broken: opfs({ sdk: createLookupFailure("UnknownError") }) },
  });

  const answer = await porter.storage("broken").file("note.txt").stat();

  expect(answer).toMatchObject({
    status: "failed",
    error: { code: "PROVIDER", message: "The provider failed." },
  });
  expect(answer.status === "failed" && answer.error.cause).toMatchObject({
    name: "UnknownError",
    message: "The browser's own text.",
  });
});

test("a root that cannot be opened is UNSUPPORTED whatever the exception, since the browser has no origin private file system to give", async () => {
  for (const refuse of ["UnknownError", "InvalidStateError", "AbortError"]) {
    const { fake, drafts } = createPorter(createFakeStorageManager({ refuse }));

    const answer = await drafts.file("note.txt").stat();

    expect(answer, refuse).toMatchObject({
      status: "failed",
      error: { code: "UNSUPPORTED" },
    });
    expect(answer.status === "failed" && answer.error.cause).toMatchObject({
      name: refuse,
    });
    expect(
      await drafts
        .file("note.txt")
        .write(source.bytes(encoder.encode("a")), { mode: "upsert" }).result,
      refuse,
    ).toMatchObject({
      status: "failed",
      effect: "none",
      attempt: 1,
      error: { code: "UNSUPPORTED" },
    });
    expect(fake.calls, refuse).toEqual(["getDirectory", "getDirectory"]);
  }
});

test("a page with no storage manager, as an insecure origin has, answers UNSUPPORTED with the TypeError as its cause", async () => {
  // @ts-expect-error navigator.storage is undefined outside a secure context, which its type does not say.
  const storage = opfs({ sdk: undefined });

  const porter = new Porter({ storages: { drafts: storage } });
  const drafts = porter.storage("drafts");

  const answer = await drafts.file("note.txt").stat();

  expect(answer).toMatchObject({
    status: "failed",
    error: { code: "UNSUPPORTED" },
  });
  expect(answer.status === "failed" && answer.error.cause).toBeInstanceOf(
    TypeError,
  );
  expect(
    await drafts
      .file("note.txt")
      .write(source.bytes(encoder.encode("a")), { mode: "upsert" }).result,
  ).toMatchObject({
    status: "failed",
    effect: "none",
    error: { code: "UNSUPPORTED" },
  });
});

test("a file locked against a new writable is UNAVAILABLE in WebKit's InvalidStateError as in the standard's NoModificationAllowedError, and keeps the old file", async () => {
  for (const lock of ["InvalidStateError", "NoModificationAllowedError"]) {
    const fake = createFakeStorageManager({ lock });

    const porter = new Porter({
      storages: { drafts: opfs({ sdk: fake.sdk }) },
      retry: { attempts: 1 },
    });

    fake.seed("porter/note.txt", encoder.encode("old"));

    const outcome = await porter
      .storage("drafts")
      .file("note.txt")
      .write(source.bytes(encoder.encode("new")), { mode: "upsert" }).result;

    expect(outcome, lock).toMatchObject({
      status: "failed",
      effect: "none",
      error: { code: "UNAVAILABLE" },
    });
    expect(
      outcome.status === "failed" && outcome.error.cause,
      lock,
    ).toMatchObject({ name: lock });
    expect(fake.read("porter/note.txt"), lock).toEqual(encoder.encode("old"));
  }
});

test("an InvalidStateError from anywhere but createWritable stays PROVIDER", async () => {
  const porter = new Porter({
    storages: {
      broken: opfs({ sdk: createLookupFailure("InvalidStateError") }),
    },
  });

  expect(await porter.storage("broken").file("note.txt").stat()).toMatchObject({
    status: "failed",
    error: { code: "PROVIDER" },
  });
});

test("a read whose File a write invalidated reads the key once more and answers the new bytes, as Chromium and Firefox name the failure", async () => {
  for (const stale of ["NotReadableError", "AbortError"]) {
    const { fake, drafts } = createPorter(createFakeStorageManager({ stale }));
    let reads = 0;

    fake.seed("porter/note.txt", encoder.encode("old"));
    fake.beforeRead(() => {
      reads += 1;

      if (reads === 1) {
        fake.seed("porter/note.txt", encoder.encode("new"));
      }
    });

    expect(
      await drafts.file("note.txt").text({ size: { maximum: 8 } }),
      stale,
    ).toEqual({ status: "found", value: "new" });
    expect(reads, stale).toBe(2);
    expect(
      fake.calls.filter((call) => call.startsWith("getFile:")),
      stale,
    ).toEqual(["getFile:porter/note.txt", "getFile:porter/note.txt"]);
  }
});

test("a read that loses its race twice fails with PROVIDER, never with torn bytes or missing", async () => {
  const { fake, drafts } = createPorter();
  let reads = 0;

  fake.seed("porter/note.txt", encoder.encode("old"));
  fake.beforeRead(() => {
    reads += 1;
    fake.seed("porter/note.txt", encoder.encode(`write ${reads}`));
  });

  const answer = await drafts.file("note.txt").bytes({ size: { maximum: 16 } });

  expect(answer).toMatchObject({
    status: "failed",
    error: { code: "PROVIDER" },
  });
  expect(answer.status === "failed" && answer.error.cause).toMatchObject({
    name: "NotReadableError",
  });
  expect(reads).toBe(2);
});

test("a read of a key another lookup cannot find is retried once and still answers missing", async () => {
  const { fake, drafts } = createPorter();

  fake.seed("porter/other.txt", encoder.encode("x"));

  expect(await drafts.file("gone.txt").bytes({ size: { maximum: 8 } })).toEqual(
    {
      status: "missing",
    },
  );
  expect(
    fake.calls.filter((call) => call === "getFileHandle:porter/gone.txt"),
  ).toHaveLength(2);
});

test("a stat and an access look again for a key that an overwrite hides for a moment", async () => {
  const { fake, drafts } = createPorter();

  fake.seed("porter/note.txt", encoder.encode("kept"));

  const file = drafts.file("note.txt");

  fake.hide(1);
  expect(await file.stat()).toMatchObject({
    status: "found",
    metadata: { size: 4 },
  });

  fake.hide(1);

  const access = await file.access();

  expect(access).toMatchObject({ status: "granted" });

  if (access.status === "granted") {
    access.release();
  }
});

test("a stat and an access of a key that stays absent look twice, no more, and answer missing", async () => {
  const { fake, drafts } = createPorter();

  fake.seed("porter/note.txt", encoder.encode("kept"));

  const file = drafts.file("note.txt");

  for (const ask of [file.stat, file.access]) {
    fake.calls.length = 0;
    fake.hide(2);
    expect(await ask()).toEqual({ status: "missing" });
    expect(
      fake.calls.filter((call) => call === "getFileHandle:porter/note.txt"),
    ).toHaveLength(2);
  }
});

test("a read over its maximum is not retried", async () => {
  const { fake, drafts } = createPorter();

  fake.seed("porter/large.bin", new Uint8Array(64));

  await drafts.file("large.bin").bytes({ size: { maximum: 8 } });

  expect(fake.calls.filter((call) => call.startsWith("getFile:"))).toHaveLength(
    1,
  );
});

test("a directory that is no single folder name throws INVALID_CONFIGURATION when the storage is created", () => {
  const fake = createFakeStorageManager();

  for (const directory of [
    "",
    ".",
    "..",
    "a/b",
    "/a",
    "a/",
    "a\\b",
    "a\u0000b",
    "a\nb",
    "a\u007fb",
  ]) {
    expect(
      () => opfs({ sdk: fake.sdk, directory }),
      JSON.stringify(directory),
    ).toThrow(expect.objectContaining({ code: "INVALID_CONFIGURATION" }));
  }

  expect(fake.calls).toEqual([]);
});

test("a folder name with spaces, dots and unicode is a directory", () => {
  const fake = createFakeStorageManager();

  for (const directory of [
    "drafts",
    "My drafts",
    "..hidden",
    "brouillons-\u00e9",
  ]) {
    expect(() => opfs({ sdk: fake.sdk, directory })).not.toThrow();
  }
});

test("a browser without createWritable fails the write with UNSUPPORTED and keeps the old file", async () => {
  const { fake, drafts } = createPorter(
    createFakeStorageManager({ writable: false }),
  );

  fake.seed("porter/note.txt", encoder.encode("old"));

  expect(
    await drafts
      .file("note.txt")
      .write(source.bytes(encoder.encode("new")), { mode: "upsert" }).result,
  ).toMatchObject({
    status: "failed",
    effect: "none",
    error: { code: "UNSUPPORTED" },
  });
  expect(fake.read("porter/note.txt")).toEqual(encoder.encode("old"));
  expect(await drafts.file("note.txt").text({ size: { maximum: 8 } })).toEqual({
    status: "found",
    value: "old",
  });
});

test("a browser without createWritable leaves no empty file at a new key, and the effect none", async () => {
  const { fake, drafts } = createPorter(
    createFakeStorageManager({ writable: false }),
  );

  expect(
    await drafts
      .file("new.txt")
      .write(source.bytes(encoder.encode("new")), { mode: "upsert" }).result,
  ).toMatchObject({
    status: "failed",
    effect: "none",
    error: { code: "UNSUPPORTED" },
  });
  expect(fake.read("porter/new.txt")).toBeNull();
});

test("a file that another tab removes right after its write closed was stored all the same", async () => {
  const { fake, drafts } = createPorter();

  fake.removeOnClose();

  expect(
    await drafts
      .file("note.txt")
      .write(source.bytes(encoder.encode("abc")), { mode: "upsert" }).result,
  ).toMatchObject({
    status: "succeeded",
    effect: "committed",
    result: { metadata: { size: 3, contentType: null, modified: null } },
  });
});
