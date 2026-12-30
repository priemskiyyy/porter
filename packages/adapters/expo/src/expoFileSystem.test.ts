import { Porter, source } from "@priemskiyyy/porter";
import { createTestClock } from "@priemskiyyy/porter/mock";
import { expoFileSystem } from "src/expoFileSystem";
import { createFakeExpoFileSystem } from "src/fakeExpoFileSystem.fixture";
import { expect, test } from "vitest";

const encoder = new TextEncoder();

const createPorter = (expo = 57) => {
  const fake = createFakeExpoFileSystem({ expo });

  const porter = new Porter({
    storages: { drafts: expoFileSystem({ sdk: fake.sdk }) },
  });

  return { fake, drafts: porter.storage("drafts") };
};

test.each([57, 58])(
  "SDK %i: bytes are staged in the cache folder, then moved into place",
  async (expo) => {
    const { fake, drafts } = createPorter(expo);

    const outcome = await drafts
      .file("note.txt")
      .write(source.bytes(encoder.encode("Hello")), { mode: "upsert" }).result;

    expect(outcome).toMatchObject({
      status: "succeeded",
      result: { metadata: { size: 5, contentType: "text/plain" } },
    });
    expect(fake.read("file:///document/porter/note.txt")).toEqual(
      encoder.encode("Hello"),
    );
    expect(
      fake.uris().filter((uri) => uri.startsWith("file:///cache/")),
    ).toEqual([]);
  },
);

test("a file URI is copied natively, never read into JavaScript memory", async () => {
  const { fake, drafts } = createPorter();

  fake.seed("file:///picker/photo.jpg", encoder.encode("jpeg"));

  await drafts
    .file("photo.jpg")
    .write(source.uri("file:///picker/photo.jpg"), { mode: "upsert" }).result;

  expect(fake.read("file:///document/porter/photo.jpg")).toEqual(
    encoder.encode("jpeg"),
  );
  expect(fake.calls.some((call) => call.startsWith("read:"))).toBe(false);
});

test("a key that names an existing folder is refused, and the folder's files survive", async () => {
  const { fake, drafts } = createPorter();

  fake.seed("file:///document/porter/photos/a.jpg", encoder.encode("a"));

  expect(
    await drafts
      .file("photos")
      .write(source.bytes(encoder.encode("x")), { mode: "upsert" }).result,
  ).toMatchObject({
    status: "failed",
    effect: "none",
    error: { code: "ALREADY_EXISTS" },
  });
  expect(fake.read("file:///document/porter/photos/a.jpg")).toEqual(
    encoder.encode("a"),
  );
});

test("a nested key creates its folders", async () => {
  const { fake, drafts } = createPorter();

  await drafts
    .scope("albums", "summer")
    .file("cat.jpg")
    .write(source.bytes(encoder.encode("c")), { mode: "upsert" }).result;

  expect(fake.read("file:///document/porter/albums/summer/cat.jpg")).toEqual(
    encoder.encode("c"),
  );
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
  expect(fake.uris()).toEqual([]);
});

test.each([57, 58])(
  "SDK %i: bytes the full disk cannot stage fail with PROVIDER: the source in memory was never unreadable",
  async (expo) => {
    const { fake, drafts } = createPorter(expo);

    fake.fill();

    expect(
      await drafts
        .file("note.txt")
        .write(source.bytes(encoder.encode("Hello")), { mode: "upsert" })
        .result,
    ).toMatchObject({
      status: "failed",
      effect: "none",
      error: { code: "PROVIDER" },
    });
  },
);

test("stat reports what the file system knows, and no custom metadata it cannot keep", async () => {
  const { drafts } = createPorter();

  await drafts.file("note.txt").write(source.bytes(encoder.encode("Hello")), {
    mode: "upsert",
    metadata: { custom: { owner: "ada" } },
  }).result;

  expect(await drafts.file("note.txt").stat()).toMatchObject({
    status: "found",
    metadata: { size: 5, contentType: "text/plain", custom: {} },
  });
});

test("a read over its maximum is refused before the file is loaded", async () => {
  const { fake, drafts } = createPorter();

  fake.seed("file:///document/porter/large.bin", new Uint8Array(64));

  expect(
    await drafts.file("large.bin").bytes({ size: { maximum: 8 } }),
  ).toMatchObject({
    status: "failed",
    error: { code: "SIZE_LIMIT" },
  });
  expect(fake.calls.some((call) => call.startsWith("read:"))).toBe(false);
});

test("access answers the file's own URI", async () => {
  const { fake, drafts } = createPorter();

  fake.seed("file:///document/porter/note.txt", encoder.encode("a"));

  expect(await drafts.file("note.txt").access()).toMatchObject({
    status: "granted",
    uri: "file:///document/porter/note.txt",
    expires: null,
  });
});

test("constructing the storage touches no file", () => {
  const fake = createFakeExpoFileSystem();

  expoFileSystem({ sdk: fake.sdk });

  expect(fake.calls).toEqual([]);
});

test("a directory that could leave the documents folder throws INVALID_CONFIGURATION when the storage is created", () => {
  const fake = createFakeExpoFileSystem();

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
      () => expoFileSystem({ sdk: fake.sdk, directory }),
      JSON.stringify(directory),
    ).toThrow(expect.objectContaining({ code: "INVALID_CONFIGURATION" }));
  }

  expect(fake.calls).toEqual([]);
});

test("a folder name, or a path of them, is a directory", () => {
  const fake = createFakeExpoFileSystem();

  for (const directory of [
    "drafts",
    "porter-device-checks/abc",
    "Mes brouillons",
    "..hidden",
  ]) {
    expect(() => expoFileSystem({ sdk: fake.sdk, directory })).not.toThrow();
  }
});

test("the folder refusal names no key", async () => {
  const { fake, drafts } = createPorter();

  fake.seed("file:///document/porter/photos/a.jpg", encoder.encode("a"));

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

test.each([57, 58])(
  "SDK %i: bytes a nearly full Android disk cuts short never replace the stored file",
  async (expo) => {
    const { fake, drafts } = createPorter(expo);

    fake.seed("file:///document/porter/note.txt", encoder.encode("old text"));
    fake.leave(4);

    const outcome = await drafts
      .file("note.txt")
      .write(source.bytes(encoder.encode("the new text")), { mode: "upsert" })
      .result;

    expect(outcome).toMatchObject({
      status: "failed",
      effect: "none",
      error: { code: "PROVIDER" },
    });
    expect(fake.read("file:///document/porter/note.txt")).toEqual(
      encoder.encode("old text"),
    );
    expect(fake.uris()).toEqual(["file:///document/porter/note.txt"]);
  },
);

test("a content URI that its provider serves as a pipe never replaces the stored file with an empty one", async () => {
  const { fake, drafts } = createPorter();

  fake.seed("file:///document/porter/scan.pdf", encoder.encode("old scan"));
  fake.seedPipe("content://drive/42", encoder.encode("a scanned page"));

  const outcome = await drafts
    .file("scan.pdf")
    .write(source.uri("content://drive/42"), { mode: "upsert" }).result;

  expect(outcome).toMatchObject({
    status: "failed",
    effect: "none",
    error: { code: "SOURCE_UNREADABLE" },
  });
  expect(fake.read("file:///document/porter/scan.pdf")).toEqual(
    encoder.encode("old scan"),
  );
});

test("a copy that comes out empty is refused by the size the source states, when the file does not know its own", async () => {
  const { fake, drafts } = createPorter();

  fake.seed("content://drive/42", new Uint8Array());

  expect(
    await drafts
      .file("scan.pdf")
      .write(source.uri("content://drive/42", { size: 14 }), {
        mode: "upsert",
      }).result,
  ).toMatchObject({ error: { code: "SOURCE_UNREADABLE" } });
});

test("a file that is empty is stored empty", async () => {
  const { fake, drafts } = createPorter();

  fake.seed("file:///picker/empty.txt", new Uint8Array());

  expect(
    await drafts
      .file("empty.txt")
      .write(source.uri("file:///picker/empty.txt"), { mode: "upsert" }).result,
  ).toMatchObject({ status: "succeeded" });
  expect(fake.read("file:///document/porter/empty.txt")).toEqual(
    new Uint8Array(),
  );
});

test("a source URI the SDK cannot make a file of fails with SOURCE_UNREADABLE", async () => {
  const { fake, drafts } = createPorter();

  expect(
    await drafts
      .file("photo.jpg")
      .write(source.uri("ph://ABC/L0/001"), { mode: "upsert" }).result,
  ).toMatchObject({
    status: "failed",
    effect: "none",
    error: { code: "SOURCE_UNREADABLE" },
  });
  expect(fake.uris()).toEqual([]);
});

test("a clock whose random reads its own state names the staged file", async () => {
  const fake = createFakeExpoFileSystem();

  const clock = {
    ...createTestClock(),
    seed: 0.5,
    random() {
      return this.seed;
    },
  };

  const porter = new Porter({
    storages: { drafts: expoFileSystem({ sdk: fake.sdk }) },
    clock,
  });

  expect(
    await porter
      .storage("drafts")
      .file("note.txt")
      .write(source.bytes(encoder.encode("Hello")), { mode: "upsert" }).result,
  ).toMatchObject({ status: "succeeded" });
});
