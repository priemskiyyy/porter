import { Porter, source } from "@priemskiyyy/porter";
import { afterEach, expect, test, vi } from "vitest";

import { memory } from "src/memory";

afterEach(() => {
  vi.unstubAllGlobals();
});

const encoder = new TextEncoder();

const createPorter = (storage = memory()) => {
  const porter = new Porter({ storages: { drafts: storage } });

  return { porter, drafts: porter.storage("drafts") };
};

test("a write is stored with its content type, custom metadata and time", async () => {
  const { drafts } = createPorter();

  const outcome = await drafts
    .file("note.txt")
    .write(
      source.bytes(encoder.encode("Hello"), { contentType: "text/plain" }),
      {
        mode: "create",
        metadata: { custom: { owner: "ada" } },
      },
    ).result;

  expect(outcome).toMatchObject({
    status: "succeeded",
    effect: "committed",
    result: {
      metadata: {
        size: 5,
        contentType: "text/plain",
        custom: { owner: "ada" },
      },
    },
  });
  expect(await drafts.file("note.txt").text({ size: { maximum: 64 } })).toEqual(
    { status: "found", value: "Hello" },
  );
});

test("a Blob source is read in full", async () => {
  const { drafts } = createPorter();

  const blob = new Blob([encoder.encode("from a blob")], {
    type: "text/plain",
  });

  await drafts.file("blob.txt").write(source.blob(blob), { mode: "create" })
    .result;

  expect(await drafts.file("blob.txt").stat()).toMatchObject({
    status: "found",
    metadata: { size: 11, contentType: "text/plain" },
  });
});

// React Native 0.86's Blob has no arrayBuffer(); its FileReader answers the
// bytes through onload, as Libraries/Blob/FileReader.js does.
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

const withoutArrayBuffer = (blob: Blob) => {
  Object.defineProperty(blob, "arrayBuffer", { value: undefined });

  return blob;
};

test("a React Native Blob, which has no arrayBuffer, is read through FileReader", async () => {
  vi.stubGlobal("FileReader", ReactNativeFileReader);

  const { drafts } = createPorter();
  const blob = withoutArrayBuffer(new Blob([encoder.encode("from a phone")]));

  await drafts.file("phone.txt").write(source.blob(blob), { mode: "create" })
    .result;

  expect(
    await drafts.file("phone.txt").text({ size: { maximum: 64 } }),
  ).toEqual({ status: "found", value: "from a phone" });
});

test("access on a platform whose Blob takes no bytes, as React Native's, fails UNSUPPORTED", async () => {
  const { drafts } = createPorter();

  await drafts
    .file("note.txt")
    .write(source.bytes(encoder.encode("hello")), { mode: "create" }).result;

  vi.stubGlobal(
    "Blob",
    class {
      constructor() {
        throw new Error(
          "Creating blobs from 'ArrayBuffer' and 'ArrayBufferView' are not supported",
        );
      }
    },
  );

  expect(await drafts.file("note.txt").access()).toMatchObject({
    status: "failed",
    error: { code: "UNSUPPORTED" },
  });
});

test("a Blob that cannot be read fails with SOURCE_UNREADABLE", async () => {
  const { drafts } = createPorter();
  const blob = new Blob(["?"]);

  Object.defineProperty(blob, "arrayBuffer", {
    value: () => Promise.reject(new Error("The file is gone.")),
  });

  expect(
    await drafts.file("blob.txt").write(source.blob(blob), { mode: "create" })
      .result,
  ).toMatchObject({
    status: "failed",
    effect: "none",
    error: { code: "SOURCE_UNREADABLE" },
  });
});

test("a write past the byte quota fails with QUOTA_EXCEEDED and changes nothing", async () => {
  const { drafts } = createPorter(memory({ quota: { bytes: 8 } }));

  await drafts
    .file("a.txt")
    .write(source.bytes(encoder.encode("12345")), { mode: "create" }).result;

  expect(
    await drafts
      .file("b.txt")
      .write(source.bytes(encoder.encode("12345")), { mode: "create" }).result,
  ).toMatchObject({
    status: "failed",
    error: { code: "QUOTA_EXCEEDED" },
  });
  expect(await drafts.file("b.txt").stat()).toEqual({ status: "missing" });
});

test("replacing a file frees the bytes it held", async () => {
  const { drafts } = createPorter(memory({ quota: { bytes: 8 } }));

  await drafts
    .file("a.txt")
    .write(source.bytes(encoder.encode("12345")), { mode: "create" }).result;

  expect(
    await drafts
      .file("a.txt")
      .write(source.bytes(encoder.encode("1234567")), { mode: "upsert" })
      .result,
  ).toMatchObject({
    status: "succeeded",
  });
});

test("a write past the file quota fails, and removing a file makes room", async () => {
  const { drafts } = createPorter(memory({ quota: { files: 1 } }));

  await drafts
    .file("a.txt")
    .write(source.bytes(encoder.encode("a")), { mode: "create" }).result;

  expect(
    (
      await drafts
        .file("b.txt")
        .write(source.bytes(encoder.encode("b")), { mode: "create" }).result
    ).status,
  ).toBe("failed");

  await drafts.file("a.txt").remove();

  expect(
    (
      await drafts
        .file("b.txt")
        .write(source.bytes(encoder.encode("b")), { mode: "create" }).result
    ).status,
  ).toBe("succeeded");
});

test("two memory storages share nothing", async () => {
  const { drafts } = createPorter();
  const other = createPorter().drafts;

  await drafts
    .file("note.txt")
    .write(source.bytes(encoder.encode("a")), { mode: "create" }).result;

  expect(await other.file("note.txt").stat()).toEqual({ status: "missing" });
});

test("reading answers a copy, so changing it changes nothing stored", async () => {
  const { drafts } = createPorter();

  await drafts
    .file("note.txt")
    .write(source.bytes(encoder.encode("abc")), { mode: "create" }).result;

  const first = await drafts.file("note.txt").bytes({ size: { maximum: 8 } });

  if (first.status === "found") {
    first.value[0] = 0;
  }

  expect(await drafts.file("note.txt").text({ size: { maximum: 8 } })).toEqual({
    status: "found",
    value: "abc",
  });
});

test("access grants an object URL that release revokes", async () => {
  const { drafts } = createPorter();

  await drafts
    .file("note.txt")
    .write(source.bytes(encoder.encode("abc"), { contentType: "text/plain" }), {
      mode: "create",
    }).result;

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

test("a quota that is no finite number of zero or more throws INVALID_CONFIGURATION when the storage is created", () => {
  for (const value of [Number.NaN, -1, Number.POSITIVE_INFINITY]) {
    for (const quota of [{ bytes: value }, { files: value }]) {
      expect(() => memory({ quota })).toThrow(
        expect.objectContaining({
          code: "INVALID_CONFIGURATION",
          message:
            "quota.bytes and quota.files must be finite numbers of zero or more.",
        }),
      );
    }
  }

  expect(() => memory({ quota: { bytes: 0, files: 0 } })).not.toThrow();
});

test("a Blob larger than the whole byte quota is refused before it is read", async () => {
  const { drafts } = createPorter(memory({ quota: { bytes: 10 } }));
  const blob = new Blob([encoder.encode("more than ten bytes")]);
  const read = vi.spyOn(blob, "arrayBuffer");

  expect(
    await drafts.file("big.bin").write(source.blob(blob), { mode: "create" })
      .result,
  ).toMatchObject({
    status: "failed",
    effect: "none",
    error: { code: "QUOTA_EXCEEDED" },
  });
  expect(read.mock.calls).toEqual([]);
  expect(await drafts.file("big.bin").stat()).toEqual({ status: "missing" });
});
