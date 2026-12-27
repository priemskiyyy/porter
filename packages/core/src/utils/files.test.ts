import { createMockStorage } from "src/mock/createMockStorage";
import { createTestClock } from "src/mock/createTestClock";
import type { AdapterAccess } from "src/types/AdapterAccess";
import { createDeferred } from "src/utils/common/createDeferred";
import { Porter } from "src/utils/Porter";
import {
  bytes,
  catchReported,
  createPorter,
  createSessionPorter,
  flush,
} from "src/utils/porter.fixture";
import { afterEach, expect, test, vi } from "vitest";

afterEach(() => {
  vi.unstubAllGlobals();
});

test("a scope and a file join their segments into the key", () => {
  const { files } = createPorter();

  expect(files.scope("albums", "summer").file("cat.jpg").key).toBe(
    "albums/summer/cat.jpg",
  );
  expect(files.scope("albums").scope("summer").file("cat.jpg").key).toBe(
    "albums/summer/cat.jpg",
  );
});

test("a key segment that is empty, a dot segment or holds a separator throws INVALID_KEY", () => {
  const { files } = createPorter();

  for (const segment of [
    "",
    ".",
    "..",
    "a/b",
    "a\\b",
    "a\u0000b",
    "a\nb",
    "a\u007fb",
    "a\u0080b",
    "\u0085",
    "a\u009fb",
    "a\ud800b",
    "\udc00",
  ]) {
    expect(() => files.file(segment)).toThrow(
      expect.objectContaining({ code: "INVALID_KEY" }),
    );
    expect(() => files.scope(segment)).toThrow(
      expect.objectContaining({ code: "INVALID_KEY" }),
    );
  }
});

test("spaces, case, Unicode and percent signs stay in a segment as they are", () => {
  const { files } = createPorter();

  expect(files.file("Ünïcode 100% .txt").key).toBe("Ünïcode 100% .txt");
  expect(files.file("cat \u{1f408}.png").key).toBe("cat \u{1f408}.png");
  expect(files.file("a\u00a0b.txt").key).toBe("a\u00a0b.txt");
});

test("an invalid segment's message never repeats it", () => {
  const { files } = createPorter();
  let message = "";

  try {
    files.file("secret/name.txt");
  } catch (error) {
    message = error instanceof Error ? error.message : "";
  }

  expect(message).toContain("key segment");
  expect(message).not.toContain("secret");
});

test("creating references calls the provider nothing", () => {
  const { files, control } = createPorter();

  files.scope("a").file("b.txt");

  expect(control.calls()).toEqual([]);
});

test("stat answers found with a frozen copy of the metadata, or missing", async () => {
  const { files, control } = createPorter();

  control.seed("note.txt", bytes("abc"), "text/plain");

  const found = await files.file("note.txt").stat();

  expect(found).toEqual({
    status: "found",
    metadata: {
      size: 3,
      contentType: "text/plain",
      modified: null,
      custom: {},
    },
  });
  expect(found.status === "found" && Object.isFrozen(found.metadata)).toBe(
    true,
  );
  expect(await files.file("absent.txt").stat()).toEqual({ status: "missing" });
});

test("bytes and text read a file back, and a missing one answers missing", async () => {
  const { files, control } = createPorter();

  control.seed("note.txt", bytes("Grüße"));

  expect(await files.file("note.txt").bytes({ size: { maximum: 64 } })).toEqual(
    {
      status: "found",
      value: bytes("Grüße"),
    },
  );
  expect(await files.file("note.txt").text({ size: { maximum: 64 } })).toEqual({
    status: "found",
    value: "Grüße",
  });
  expect(
    await files.file("absent.txt").text({ size: { maximum: 64 } }),
  ).toEqual({ status: "missing" });
});

test("text decodes the same without TextDecoder, as on Hermes", async () => {
  const { files, control } = createPorter();

  control.seed(
    "note.txt",
    new Uint8Array([0xef, 0xbb, 0xbf, ...bytes("Grüße 👋"), 0xff]),
  );
  vi.stubGlobal("TextDecoder", undefined);

  expect(await files.file("note.txt").text({ size: { maximum: 64 } })).toEqual({
    status: "found",
    value: "Grüße 👋\ufffd",
  });
});

test("a read over its maximum fails with SIZE_LIMIT, and a maximum below 1 throws", async () => {
  const { files, control } = createPorter();

  control.seed("note.txt", bytes("abcdef"));

  expect(
    await files.file("note.txt").bytes({ size: { maximum: 3 } }),
  ).toMatchObject({
    status: "failed",
    error: { code: "SIZE_LIMIT" },
  });
  expect(() => files.file("note.txt").bytes({ size: { maximum: 0 } })).toThrow(
    expect.objectContaining({ code: "INVALID_CONFIGURATION" }),
  );
});

test("bytes an adapter returns beyond the maximum, as a file that grew after its size was checked, fail with SIZE_LIMIT", async () => {
  const porter = new Porter({
    storages: {
      grown: {
        name: "grown",
        native: null,
        operations: { read: async () => bytes("abcdef") },
      },
    },
  });

  expect(
    await porter
      .storage("grown")
      .file("note.txt")
      .bytes({ size: { maximum: 3 } }),
  ).toMatchObject({ status: "failed", error: { code: "SIZE_LIMIT" } });
  expect(
    await porter
      .storage("grown")
      .file("note.txt")
      .bytes({ size: { maximum: 6 } }),
  ).toEqual({ status: "found", value: bytes("abcdef") });
});

test("remove answers removed, then missing", async () => {
  const { files, control } = createPorter();

  control.seed("note.txt", bytes("abc"));

  expect(await files.file("note.txt").remove()).toEqual({ status: "removed" });
  expect(await files.file("note.txt").remove()).toEqual({ status: "missing" });
});

test("access grants a URI with a release that is harmless twice", async () => {
  const { files, control } = createPorter();

  control.seed("note.txt", bytes("abc"));

  const answer = await files.file("note.txt").access();

  expect(answer).toMatchObject({
    status: "granted",
    uri: "mock://note.txt",
    expires: null,
  });

  if (answer.status === "granted") {
    answer.release();
    answer.release();
  }
});

test("an operation the adapter lacks answers UNSUPPORTED to a caller the types missed", async () => {
  const { porter } = createSessionPorter(async () => {
    throw new Error("unused");
  });

  const file = porter.storage("custom").file("note.txt");
  // @ts-expect-error The adapter has no stat, so only an untyped caller reaches it.
  const answer = await file.stat();

  expect(answer).toMatchObject({
    status: "failed",
    error: { code: "UNSUPPORTED" },
  });
});

test("an operation's signal, deadline and dispose end it at once, and a late answer changes nothing", async () => {
  const { files, porter, clock } = createPorter();
  const controller = new AbortController();

  const cancelled = files.file("a.txt").stat({ signal: controller.signal });
  const timed = files.file("b.txt").stat({ timeout: 100 });

  controller.abort();
  clock.advance(100);

  expect(await cancelled).toMatchObject({
    status: "failed",
    error: { code: "CANCELLED" },
  });
  expect(await timed).toMatchObject({
    status: "failed",
    error: { code: "TIMEOUT" },
  });

  const pending = files.file("c.txt").stat();

  porter.dispose();

  expect(await pending).toMatchObject({
    status: "failed",
    error: { code: "DISPOSED" },
  });
  expect(await files.file("d.txt").stat()).toMatchObject({
    status: "failed",
    error: { code: "DISPOSED" },
  });
});

test("a provider failure answers failed, never rejects", async () => {
  const { files, control } = createPorter();

  control.seed("note.txt", bytes("abcdef"));

  await expect(
    files.file("note.txt").bytes({ size: { maximum: 1 } }),
  ).resolves.toMatchObject({
    status: "failed",
  });
  await flush();
});

test("an unknown storage name throws INVALID_CONFIGURATION for a caller the types missed, an inherited property name included", () => {
  const { porter } = createPorter();

  for (const name of ["elsewhere", "constructor", "__proto__", "toString"]) {
    const open = () =>
      // @ts-expect-error Only configured storages exist.
      porter.storage(name);

    expect(open, name).toThrow(
      expect.objectContaining({ code: "INVALID_CONFIGURATION" }),
    );
  }
});

test("an operation whose signal is already aborted never reaches the provider", async () => {
  const { files, control } = createPorter();
  const controller = new AbortController();

  controller.abort();

  expect(
    await files.file("note.txt").stat({ signal: controller.signal }),
  ).toMatchObject({
    status: "failed",
    error: { code: "CANCELLED" },
  });
  expect(control.calls()).toEqual([]);
});

test("an adapter that breaks its types still answers a failed result, and never rejects", async () => {
  const stat = async () => ({ size: 1, contentType: null, custom: {} });
  const access = async () => ({ uri: "blob:x" });

  const porter = new Porter({
    storages: {
      // @ts-expect-error The adapter omits `modified` and `expires`, as an untyped adapter can.
      broken: { name: "broken", native: null, operations: { stat, access } },
    },
    clock: createTestClock(),
  });

  const file = porter.storage("broken").file("note.txt");

  // @ts-expect-error The broken storage's type no longer names its operations.
  const stated = await file.stat();
  // @ts-expect-error The broken storage's type no longer names its operations.
  const granted = await file.access();

  expect(stated).toMatchObject({
    status: "failed",
    error: { code: "PROVIDER" },
  });
  expect(granted).toMatchObject({
    status: "failed",
    error: { code: "PROVIDER" },
  });
});

test("the storages are read once at construction, so a later change to the object changes nothing", async () => {
  const { storage } = createMockStorage();
  const storages = { first: storage };
  const porter = new Porter({ storages, clock: createTestClock() });

  // @ts-expect-error The object was typed with one storage.
  storages.late = storage;
  // @ts-expect-error A storage the type requires is removed, as a mutable object allows.
  delete storages.first;

  expect(() =>
    // @ts-expect-error Only the storage present at construction exists.
    porter.storage("late"),
  ).toThrow(expect.objectContaining({ code: "INVALID_CONFIGURATION" }));
  expect(await porter.storage("first").file("note.txt").stat()).toMatchObject({
    status: "missing",
  });
});

// A storage whose grant is answered by hand, and counts its releases.
const createHeldAccess = () => {
  const answer = createDeferred<AdapterAccess>();
  const controller = new AbortController();
  let released = 0;

  const porter = new Porter({
    storages: {
      grants: {
        name: "grants",
        native: null,
        operations: { access: () => answer.promise },
      },
    },
  });

  return {
    controller,
    pending: porter
      .storage("grants")
      .file("a.txt")
      .access({ signal: controller.signal }),
    grant: (release: () => void | Promise<void> = () => {}) => {
      const access = {
        uri: "blob:1",
        expires: null,
        release: () => {
          released += 1;

          return release();
        },
      };

      answer.resolve(access);
    },
    released: () => released,
  };
};

test("a grant that arrives after its operation ended is released, since nobody else can", async () => {
  const { controller, pending, grant, released } = createHeldAccess();

  controller.abort();
  grant();

  expect(await pending).toMatchObject({ error: { code: "CANCELLED" } });
  await flush();
  expect(released()).toBe(1);
});

// How an adapter's release fails: at once, or later through a promise that its type lets pass.
const FAILING_RELEASES = [
  {
    how: "throws",
    release: () => {
      throw new Error("The URL was revoked already.");
    },
  },
  {
    how: "rejects",
    release: async () => {
      throw new Error("The URL was revoked already.");
    },
  },
];

test.each(FAILING_RELEASES)(
  "a release that $how never reaches whoever called it, and its error is reported once",
  async ({ release }) => {
    const errors = catchReported();
    const { pending, grant, released } = createHeldAccess();

    grant(release);

    const answer = await pending;

    if (answer.status !== "granted") {
      throw new Error(`The access answered ${answer.status}.`);
    }

    expect(answer.release()).toBeUndefined();
    answer.release();
    await flush();

    expect(released()).toBe(1);
    expect(errors).toEqual(["The URL was revoked already."]);
  },
);

test.each(FAILING_RELEASES)(
  "a grant that arrives late and whose release $how changes no answer, and its error is reported once",
  async ({ release }) => {
    const errors = catchReported();
    const { controller, pending, grant, released } = createHeldAccess();

    controller.abort();
    grant(release);

    expect(await pending).toMatchObject({ error: { code: "CANCELLED" } });
    await flush();
    expect(released()).toBe(1);
    expect(errors).toEqual(["The URL was revoked already."]);
  },
);

test("a grant that arrived in time stays, also when its signal aborts afterwards", async () => {
  const { controller, pending, grant, released } = createHeldAccess();

  grant();

  expect(await pending).toMatchObject({ status: "granted" });
  controller.abort();
  await flush();
  expect(released()).toBe(0);
});

test("text of more bytes than a string can hold answers failed, and never rejects", async () => {
  // One byte more than the longest string of V8, and never touched, so it costs no memory.
  const size = 2 ** 29;

  const porter = new Porter({
    storages: {
      large: {
        name: "large",
        native: null,
        operations: { read: async () => new Uint8Array(size) },
      },
    },
  });

  expect(
    await porter
      .storage("large")
      .file("a.txt")
      .text({ size: { maximum: size } }),
  ).toMatchObject({ status: "failed", error: { code: "PROVIDER" } });
}, 60_000);
