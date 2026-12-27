import { Porter, source } from "@priemskiyyy/porter";
import type { PorterDiagnostics } from "@priemskiyyy/porter";
import { createTestClock } from "@priemskiyyy/porter/mock";
import { blobUtilFileSystem } from "src/blobUtilFileSystem";
import { createFakeBlobUtil } from "src/fakeBlobUtil.fixture";
import { expect, test } from "vitest";

const encoder = new TextEncoder();

const createPorter = () => {
  const fake = createFakeBlobUtil();

  const porter = new Porter({
    storages: { drafts: blobUtilFileSystem({ sdk: fake.sdk }) },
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

test("bytes are staged in the cache folder, then moved into place", async () => {
  const { fake, drafts } = createPorter();

  const outcome = await drafts
    .file("note.txt")
    .write(source.bytes(encoder.encode("Hello")), { mode: "upsert" }).result;

  expect(outcome).toMatchObject({
    status: "succeeded",
    result: { metadata: { size: 5, contentType: null } },
  });
  expect(fake.read("/documents/porter/note.txt")).toEqual(
    encoder.encode("Hello"),
  );
  expect(fake.calls.filter((call) => call.startsWith("mv:"))).toHaveLength(1);
  expect(fake.paths()).toEqual(["/documents/porter/note.txt"]);
});

test("a file URI is copied natively from its path, never read into JavaScript memory", async () => {
  const { fake, drafts } = createPorter();

  fake.seed("/picker/photo.jpg", encoder.encode("jpeg"));

  await drafts
    .file("photo.jpg")
    .write(source.uri("file:///picker/photo.jpg"), { mode: "upsert" }).result;

  expect(fake.read("/documents/porter/photo.jpg")).toEqual(
    encoder.encode("jpeg"),
  );
  expect(fake.calls).toContain("cp:/picker/photo.jpg");
  expect(fake.calls.some((call) => call.startsWith("readFile:"))).toBe(false);
});

test("upsert replaces an existing file, which the SDK will not move onto", async () => {
  const { fake, drafts } = createPorter();

  fake.seed("/documents/porter/note.txt", encoder.encode("old"));

  expect(
    await drafts
      .file("note.txt")
      .write(source.bytes(encoder.encode("new")), { mode: "upsert" }).result,
  ).toMatchObject({ status: "succeeded", effect: "committed" });
  expect(fake.read("/documents/porter/note.txt")).toEqual(
    encoder.encode("new"),
  );
});

test("a key that names an existing folder is refused, and the folder's files survive", async () => {
  const { fake, drafts } = createPorter();

  fake.seed("/documents/porter/photos/a.jpg", encoder.encode("a"));

  expect(
    await drafts
      .file("photos")
      .write(source.bytes(encoder.encode("x")), { mode: "upsert" }).result,
  ).toMatchObject({
    status: "failed",
    effect: "none",
    error: { code: "ALREADY_EXISTS" },
  });
  expect(fake.read("/documents/porter/photos/a.jpg")).toEqual(
    encoder.encode("a"),
  );
});

test("a nested key creates its folders", async () => {
  const { fake, drafts } = createPorter();

  await drafts
    .scope("albums", "summer")
    .file("cat.jpg")
    .write(source.bytes(encoder.encode("c")), { mode: "upsert" }).result;

  expect(fake.read("/documents/porter/albums/summer/cat.jpg")).toEqual(
    encoder.encode("c"),
  );
  expect(fake.calls).toContain("mkdir:/documents/porter/albums/summer");
});

test("two writes into one new folder at once both land", async () => {
  const { fake, drafts } = createPorter();
  const album = drafts.scope("albums", "winter");

  const outcomes = await Promise.all([
    album.file("a.txt").write(source.bytes(encoder.encode("a")), {
      mode: "upsert",
    }).result,
    album.file("b.txt").write(source.bytes(encoder.encode("b")), {
      mode: "upsert",
    }).result,
  ]);

  expect(outcomes.map((outcome) => outcome.status)).toEqual([
    "succeeded",
    "succeeded",
  ]);
  expect(
    fake.calls.filter(
      (call) => call === "mkdir:/documents/porter/albums/winter",
    ),
  ).toHaveLength(2);
});

test("a missing source fails with SOURCE_UNREADABLE and leaves nothing staged", async () => {
  const { fake, drafts } = createPorter();

  expect(
    await drafts
      .file("photo.jpg")
      .write(source.uri("file:///picker/gone.jpg"), { mode: "upsert" }).result,
  ).toMatchObject({
    status: "failed",
    effect: "none",
    error: { code: "SOURCE_UNREADABLE" },
  });
  expect(fake.paths()).toEqual([]);
});

test("bytes the full disk cannot stage fail with PROVIDER: the source in memory was never unreadable", async () => {
  const { fake, drafts } = createPorter();

  fake.fill();

  expect(
    await drafts
      .file("note.txt")
      .write(source.bytes(new TextEncoder().encode("Hello")), {
        mode: "upsert",
      }).result,
  ).toMatchObject({
    status: "failed",
    effect: "none",
    error: { code: "PROVIDER" },
  });
});

test("a write cancelled after staging removes what it staged", async () => {
  const { fake, porter, drafts } = createPorter();

  const transfer = drafts
    .file("note.txt")
    .write(source.bytes(encoder.encode("Hello")), { mode: "upsert" });

  const stop = transfer.state.subscribe(() => {
    const state = transfer.state.get();

    if (state.status === "running" && state.stage === "transferring") {
      transfer.cancel();
    }
  });

  expect(await transfer.result).toMatchObject({
    status: "cancelled",
    effect: "none",
  });
  stop();
  await waitForIdle(porter.diagnostics);
  expect(fake.calls.some((call) => call.startsWith("writeFile:"))).toBe(true);
  expect(fake.paths()).toEqual([]);
});

test("a source URI that names a folder is refused before it is copied", async () => {
  const { fake, drafts } = createPorter();

  fake.folder("/picker/album");

  expect(
    await drafts
      .file("album")
      .write(source.uri("file:///picker/album"), { mode: "upsert" }).result,
  ).toMatchObject({ status: "failed", error: { code: "SOURCE_UNREADABLE" } });
  expect(fake.calls.some((call) => call.startsWith("cp:"))).toBe(false);
});

test("stat reports what the file system knows, and no type or custom metadata it cannot keep", async () => {
  const { drafts } = createPorter();

  await drafts.file("note.txt").write(source.bytes(encoder.encode("Hello")), {
    mode: "upsert",
    metadata: { contentType: "text/plain", custom: { owner: "ada" } },
  }).result;

  expect(await drafts.file("note.txt").stat()).toEqual({
    status: "found",
    metadata: {
      size: 5,
      contentType: null,
      modified: { at: 1_001 },
      custom: {},
    },
  });
});

test("a read answers every byte the SDK reports as a signed number", async () => {
  const { fake, drafts } = createPorter();
  const bytes = new Uint8Array([0, 127, 128, 255]);

  fake.seed("/documents/porter/raw.bin", bytes);

  expect(await drafts.file("raw.bin").bytes({ size: { maximum: 8 } })).toEqual({
    status: "found",
    value: bytes,
  });
});

test("a read over its maximum is refused before the file is loaded", async () => {
  const { fake, drafts } = createPorter();

  fake.seed("/documents/porter/large.bin", new Uint8Array(64));

  expect(
    await drafts.file("large.bin").bytes({ size: { maximum: 8 } }),
  ).toMatchObject({
    status: "failed",
    error: { code: "SIZE_LIMIT" },
  });
  expect(fake.calls.some((call) => call.startsWith("readFile:"))).toBe(false);
});

test("a folder at a key is no file: it stats, reads, removes and grants as missing, and survives", async () => {
  const { fake, drafts } = createPorter();
  const folder = drafts.file("photos");

  fake.seed("/documents/porter/photos/a.jpg", encoder.encode("a"));

  expect([
    (await folder.stat()).status,
    (await folder.bytes({ size: { maximum: 8 } })).status,
    (await folder.remove()).status,
    (await folder.access()).status,
  ]).toEqual(["missing", "missing", "missing", "missing"]);
  expect(fake.read("/documents/porter/photos/a.jpg")).toEqual(
    encoder.encode("a"),
  );
});

test("access answers a file URI of the file's own path", async () => {
  const { fake, drafts } = createPorter();

  fake.seed("/documents/porter/note.txt", encoder.encode("a"));

  expect(await drafts.file("note.txt").access()).toMatchObject({
    status: "granted",
    uri: "file:///documents/porter/note.txt",
    expires: null,
  });
});

test("a percent-encoded file URI is decoded to the path the picker holds", async () => {
  const { fake, drafts } = createPorter();

  fake.seed("/picker/My Photo #1.jpg", encoder.encode("jpeg"));

  expect(
    await drafts
      .file("photo.jpg")
      .write(source.uri("file:///picker/My%20Photo%20%231.jpg"), {
        mode: "upsert",
      }).result,
  ).toMatchObject({ status: "succeeded" });
  expect(fake.read("/documents/porter/photo.jpg")).toEqual(
    encoder.encode("jpeg"),
  );
});

test("a file URI that is not validly encoded is SOURCE_UNREADABLE", async () => {
  const { drafts } = createPorter();

  expect(
    await drafts
      .file("photo.jpg")
      .write(source.uri("file:///picker/100%.jpg"), { mode: "upsert" }).result,
  ).toMatchObject({ status: "failed", error: { code: "SOURCE_UNREADABLE" } });
});

test("access encodes a key that a URI would misread", async () => {
  const { fake, drafts } = createPorter();

  fake.seed("/documents/porter/Report #1 100%.pdf", encoder.encode("a"));

  expect(await drafts.file("Report #1 100%.pdf").access()).toMatchObject({
    status: "granted",
    uri: "file:///documents/porter/Report%20%231%20100%25.pdf",
  });
});

test("constructing the storage touches no file", () => {
  const fake = createFakeBlobUtil();

  blobUtilFileSystem({ sdk: fake.sdk });

  expect(fake.calls).toEqual([]);
});

test("a directory that could leave the documents folder throws INVALID_CONFIGURATION when the storage is created", () => {
  const fake = createFakeBlobUtil();

  for (const directory of [
    "",
    ".",
    "..",
    "../x",
    "a/../b",
    "a/./b",
    "a//b",
    "/absolute",
    "trailing/",
    "a\\b",
    "a\u0000b",
    "a\nb",
    "a\u007fb",
  ]) {
    expect(
      () => blobUtilFileSystem({ sdk: fake.sdk, directory }),
      JSON.stringify(directory),
    ).toThrow(expect.objectContaining({ code: "INVALID_CONFIGURATION" }));
  }

  expect(fake.calls).toEqual([]);
});

test("a folder name, or a path of them, is a directory", () => {
  const fake = createFakeBlobUtil();

  for (const directory of [
    "drafts",
    "porter-device-checks/abc",
    "Mes brouillons",
    "..hidden",
  ]) {
    expect(() =>
      blobUtilFileSystem({ sdk: fake.sdk, directory }),
    ).not.toThrow();
  }
});

test("the folder refusal names no key", async () => {
  const { fake, drafts } = createPorter();

  fake.seed("/documents/porter/photos/a.jpg", encoder.encode("a"));

  expect(
    await drafts
      .file("photos")
      .write(source.bytes(encoder.encode("x")), { mode: "upsert" }).result,
  ).toMatchObject({
    status: "failed",
    error: {
      code: "ALREADY_EXISTS",
      message: "A folder already exists at this key.",
    },
  });
});

test("a file the full disk cannot copy fails with PROVIDER, since its path was checked to hold a file", async () => {
  const { fake, drafts } = createPorter();

  fake.seed("/picker/photo.jpg", encoder.encode("jpeg"));
  fake.fill();

  expect(
    await drafts
      .file("photo.jpg")
      .write(source.uri("file:///picker/photo.jpg"), { mode: "upsert" }).result,
  ).toMatchObject({
    status: "failed",
    effect: "none",
    error: { code: "PROVIDER" },
  });
});

test("an asset iOS cannot resolve, which is copied to nothing, fails with SOURCE_UNREADABLE", async () => {
  const { fake, drafts } = createPorter();

  expect(
    await drafts
      .file("cat.jpg")
      .write(source.uri("assets-library://asset/1"), { mode: "upsert" }).result,
  ).toMatchObject({
    status: "failed",
    effect: "none",
    error: { code: "SOURCE_UNREADABLE" },
  });
  expect(fake.paths()).toEqual([]);
});

test("a clock whose random reads its own state names the staged file", async () => {
  const fake = createFakeBlobUtil();

  const clock = {
    ...createTestClock(),
    seed: 0.5,
    random() {
      return this.seed;
    },
  };

  const porter = new Porter({
    storages: { drafts: blobUtilFileSystem({ sdk: fake.sdk }) },
    clock,
  });

  expect(
    await porter
      .storage("drafts")
      .file("note.txt")
      .write(source.bytes(encoder.encode("Hello")), { mode: "upsert" }).result,
  ).toMatchObject({ status: "succeeded" });
});
