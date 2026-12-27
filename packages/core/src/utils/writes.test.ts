import { createTestClock } from "src/mock/createTestClock";
import type { AdapterCommit } from "src/types/AdapterCommit";
import type { AttemptContext } from "src/types/AttemptContext";
import type { TransferProgress } from "src/types/TransferProgress";
import type { TransferState } from "src/types/TransferState";
import { Porter } from "src/utils/Porter";
import {
  METADATA,
  bytes,
  createPorter,
  createSessionPorter,
  flush,
  note,
} from "src/utils/porter.fixture";
import { PorterError } from "src/utils/PorterError";
import { source } from "src/utils/source";
import { expect, test } from "vitest";

test("a write returns queued at once and starts on a later turn", async () => {
  const { files, control } = createPorter();
  const transfer = files.file("note.txt").write(note(), { mode: "create" });

  expect(transfer.state.get().status).toBe("queued");
  expect(control.calls()).toEqual([]);
  expect(control.sessions()).toBe(0);

  await transfer.result;

  expect(control.calls()).toEqual(["write:note.txt"]);
});

test("a write passes through queued, running stages and succeeds committed", async () => {
  const { files } = createPorter();
  const transfer = files.file("note.txt").write(note(), { mode: "create" });
  const seen: TransferState[] = [];

  transfer.state.subscribe(() => {
    seen.push(transfer.state.get());
  });

  const outcome = await transfer.result;

  const phases = seen.flatMap((state, index) => {
    const label =
      state.status === "running" ? `running:${state.stage}` : state.status;

    const previous = seen[index - 1];

    const before =
      previous?.status === "running"
        ? `running:${previous.stage}`
        : previous?.status;

    if (label === before) {
      return [];
    }

    return [label];
  });

  expect(phases).toEqual([
    "running:preparing",
    "running:transferring",
    "succeeded",
  ]);
  expect(outcome).toBe(transfer.state.get());
  expect(outcome.status === "succeeded" ? outcome.result : null).toEqual({
    key: "note.txt",
    metadata: {
      size: 13,
      contentType: "text/plain",
      modified: { at: 0 },
      custom: {},
    },
    completion: "provider",
  });
});

test("every snapshot is frozen and keeps its identity until something changes", async () => {
  const { files } = createPorter();
  const transfer = files.file("note.txt").write(note(), { mode: "create" });
  const first = transfer.state.get();

  expect(Object.isFrozen(first)).toBe(true);
  expect(Object.isFrozen(first.progress)).toBe(true);
  expect(transfer.state.get()).toBe(first);

  const outcome = await transfer.result;

  expect(Object.isFrozen(outcome)).toBe(true);
  expect(
    outcome.status === "succeeded" &&
      Object.isFrozen(outcome.result.metadata.custom),
  ).toBe(true);
});

test("the effect is none before any byte left, unknown while sending and committed after", async () => {
  const { files, control } = createPorter();

  control.script({ outcome: "hold" });

  const transfer = files.file("note.txt").write(note(), { mode: "create" });

  await flush();

  expect(transfer.state.get()).toMatchObject({
    status: "running",
    effect: "none",
  });

  control.held()[0]?.release();

  const effects: string[] = [];

  transfer.state.subscribe(() => {
    effects.push(transfer.state.get().effect);
  });

  await transfer.result;

  expect(effects).toContain("unknown");
  expect(transfer.state.get().effect).toBe("committed");
});

test("the write's content type and custom metadata override the source's", async () => {
  const { files, control } = createPorter();

  await files.file("note.txt").write(note(), {
    mode: "create",
    metadata: { contentType: "text/markdown", custom: { album: "summer" } },
  }).result;

  expect(control.file("note.txt")?.metadata).toMatchObject({
    contentType: "text/markdown",
    custom: { album: "summer" },
  });
});

test("changing the options object after the call changes nothing", async () => {
  const { files, control } = createPorter();
  const custom: Record<string, string> = { album: "summer" };

  const transfer = files
    .file("note.txt")
    .write(note(), { mode: "create", metadata: { custom } });

  custom["album"] = "winter";
  await transfer.result;

  expect(control.file("note.txt")?.metadata.custom).toEqual({
    album: "summer",
  });
});

test("a source copies its bytes, so changing the view afterwards changes nothing", async () => {
  const { files, control } = createPorter();
  const view = bytes("abc");

  const transfer = files
    .file("note.txt")
    .write(source.bytes(view), { mode: "create" });

  view[0] = 0;
  await transfer.result;

  expect(control.file("note.txt")?.bytes).toEqual(bytes("abc"));
});

// An attempt that runs until Porter aborts it, reporting what it was told to.
// Commits when the report did not end the write, so a guard that is gone turns a test red and never leaves it waiting.
const runUnlessAborted =
  (report: (context: AttemptContext) => void) => (context: AttemptContext) =>
    new Promise<AdapterCommit>((resolve, reject) => {
      context.signal.addEventListener("abort", () =>
        reject(new PorterError({ code: "CANCELLED" })),
      );
      report(context);
      resolve({ metadata: METADATA });
    });

test("a source of unknown size is held to the limit by the bytes the adapter reports sending", async () => {
  const signals: AbortSignal[] = [];

  const { custom } = createSessionPorter(
    runUnlessAborted((context) => {
      signals.push(context.signal);
      context.effect("unknown");
      context.progress(8, null);
      context.progress(12, null);
    }),
  );

  const transfer = custom
    .file("clip.mov")
    .write(source.uri("file:///clip.mov"), {
      mode: "create",
      validation: { size: { maximum: 10 } },
    });

  expect(await transfer.result).toMatchObject({
    status: "failed",
    effect: "unknown",
    error: { code: "SIZE_LIMIT" },
  });
  expect(signals.map((signal) => signal.aborted)).toEqual([true]);
});

test("a total over the limit fails the write before a byte left", async () => {
  const { custom } = createSessionPorter(
    runUnlessAborted((context) => {
      context.progress(0, 20);
    }),
  );

  const transfer = custom
    .file("clip.mov")
    .write(source.uri("file:///clip.mov"), {
      mode: "upsert",
      validation: { size: { maximum: 10 } },
    });

  expect(await transfer.result).toMatchObject({
    status: "failed",
    effect: "none",
    attempt: 1,
    error: { code: "SIZE_LIMIT" },
  });
});

test("a write cancelled as its attempt starts never calls the session's run", async () => {
  let runs = 0;

  const { custom } = createSessionPorter(async () => {
    runs += 1;

    return { metadata: METADATA };
  });

  const transfer = custom.file("note.txt").write(note(), { mode: "create" });

  transfer.state.subscribe(() => {
    if (transfer.state.get().status === "running") {
      transfer.cancel();
    }
  });

  expect(await transfer.result).toMatchObject({
    status: "cancelled",
    effect: "none",
  });
  await flush();
  expect(runs).toBe(0);
});

test("progress within an attempt never goes back, whatever the adapter reports", async () => {
  const { custom } = createSessionPorter(async (context) => {
    context.progress(10, 20);
    context.progress(4, 20);

    return { metadata: METADATA };
  });

  const transfer = custom.file("note.txt").write(note(), { mode: "upsert" });
  const seen: number[] = [];

  transfer.state.subscribe(() => {
    seen.push(transfer.state.get().progress.transferred);
  });
  await transfer.result;

  expect(Math.min(...seen.slice(seen.indexOf(10)))).toBe(10);
});

test("a source of known size within its limit is not failed by progress that counts a form's own bytes", async () => {
  const { custom } = createSessionPorter(async (context) => {
    context.effect("unknown");
    context.progress(20, 20);

    return { metadata: METADATA };
  });

  const transfer = custom.file("note.txt").write(note(), {
    mode: "create",
    validation: { size: { maximum: 16 } },
  });

  expect(await transfer.result).toMatchObject({
    status: "succeeded",
    effect: "committed",
  });
});

test("a source larger than the validation allows fails with SIZE_LIMIT before any provider call", async () => {
  const { files, control } = createPorter();

  const outcome = await files.file("note.txt").write(note(), {
    mode: "create",
    validation: { size: { maximum: 4 } },
  }).result;

  expect(outcome).toMatchObject({
    status: "failed",
    effect: "none",
    error: { code: "SIZE_LIMIT" },
  });
  expect(control.calls()).toEqual([]);
});

test("a content type outside the allow list fails with CONTENT_TYPE_REJECTED", async () => {
  const { files } = createPorter();

  const outcome = await files.file("note.txt").write(note(), {
    mode: "create",
    validation: { contentTypes: ["image/*"] },
  }).result;

  expect(outcome).toMatchObject({
    status: "failed",
    error: { code: "CONTENT_TYPE_REJECTED" },
  });
});

test("a type family in the allow list accepts its members, ignoring case and parameters", async () => {
  const { files } = createPorter();

  const outcome = await files
    .file("photo.jpg")
    .write(
      source.bytes(bytes("jpeg"), { contentType: "Image/JPEG; quality=90" }),
      { mode: "create", validation: { contentTypes: ["image/*"] } },
    ).result;

  expect(outcome.status).toBe("succeeded");
});

test("an exact entry in the allow list accepts that type, ignoring case, spaces and parameters, and nothing longer or shorter", async () => {
  const { files } = createPorter();
  const validation = { contentTypes: [" Image/PNG "] };

  const cases: [string, "succeeded" | "failed"][] = [
    ["image/png", "succeeded"],
    ["IMAGE/PNG; charset=binary", "succeeded"],
    ["image/pngx", "failed"],
    ["image/png/extra", "failed"],
    ["image/", "failed"],
    ["image/jpeg", "failed"],
  ];

  for (const [contentType, status] of cases) {
    const outcome = await files
      .file(`${status}-${contentType.length}.bin`)
      .write(source.bytes(bytes("?"), { contentType }), {
        mode: "create",
        validation,
      }).result;

    expect(outcome.status, contentType).toBe(status);
  }
});

test("a source with no content type never passes an allow list", async () => {
  const { files } = createPorter();

  const transfer = files.file("blob.bin").write(source.bytes(bytes("?")), {
    mode: "create",
    validation: { contentTypes: ["application/octet-stream"] },
  });

  await flush();

  expect(transfer.state.get()).toMatchObject({
    status: "failed",
    error: { code: "CONTENT_TYPE_REJECTED" },
  });
});

test("create over an existing file fails with ALREADY_EXISTS and no effect", async () => {
  const { files, control } = createPorter();

  control.seed("note.txt", bytes("first"));

  const outcome = await files.file("note.txt").write(note(), { mode: "create" })
    .result;

  expect(outcome).toMatchObject({
    status: "failed",
    effect: "none",
    error: { code: "ALREADY_EXISTS" },
  });
  expect(control.file("note.txt")?.bytes).toEqual(bytes("first"));
});

test("upsert replaces an existing file", async () => {
  const { files, control } = createPorter();

  control.seed("note.txt", bytes("first"));
  await files.file("note.txt").write(note("second"), { mode: "upsert" }).result;

  expect(control.file("note.txt")?.bytes).toEqual(bytes("second"));
});

test("progress reports bytes sent against the source's size", async () => {
  const { files, clock } = createPorter();

  const transfer = files
    .file("note.txt")
    .write(note("12345678"), { mode: "create" });

  expect(transfer.state.get().progress).toEqual({ transferred: 0, total: 8 });

  const outcome = await transfer.result;

  expect(outcome.progress).toEqual({ transferred: 8, total: 8 });
  expect(clock.pending()).toBe(0);
});

test("a timeout longer than a timer can hold throws INVALID_CONFIGURATION instead of firing at once", () => {
  const { files } = createPorter();

  expect(() =>
    files.file("note.txt").write(note(), { mode: "create", timeout: 2 ** 31 }),
  ).toThrow(expect.objectContaining({ code: "INVALID_CONFIGURATION" }));
});

test("a content type with a control character is rejected before anything is sent, with or without an allow list", async () => {
  const { files, control } = createPorter();

  for (const contentType of [
    "image/png\r\nX-Injected: 1",
    "image/png\u0000",
    "image/\u007fpng",
  ]) {
    for (const validation of [undefined, { contentTypes: ["image/*"] }]) {
      const outcome = await files
        .file("photo.png")
        .write(source.bytes(bytes("?"), { contentType }), {
          mode: "create",
          ...(validation === undefined ? {} : { validation }),
        }).result;

      expect(outcome, JSON.stringify(contentType)).toMatchObject({
        status: "failed",
        effect: "none",
        error: { code: "CONTENT_TYPE_REJECTED" },
      });
    }
  }

  expect(control.calls()).toEqual([]);
});

test("progress that is no count of bytes is ignored, and a success ends with its progress complete", async () => {
  const { custom } = createSessionPorter(async (context) => {
    context.progress(Number.NaN, Number.NaN);
    context.progress(-5, -1);
    context.progress(Number.POSITIVE_INFINITY, Number.NaN);
    context.progress(4, 10);

    return { metadata: METADATA };
  });

  const transfer = custom.file("note.txt").write(note(), { mode: "upsert" });
  const seen: { transferred: number; total: number | null }[] = [];

  transfer.state.subscribe(() => {
    seen.push(transfer.state.get().progress);
  });
  await transfer.result;

  expect(
    seen.every(
      ({ transferred, total }) =>
        Number.isFinite(transferred) &&
        transferred >= 0 &&
        (total === null || (Number.isFinite(total) && total >= 0)),
    ),
  ).toBe(true);
  expect(transfer.state.get().progress).toEqual({ transferred: 10, total: 10 });
});

test("an invalid timeout throws INVALID_CONFIGURATION synchronously", () => {
  const { files } = createPorter();

  expect(() =>
    files.file("note.txt").write(note(), { mode: "create", timeout: 0 }),
  ).toThrow(expect.objectContaining({ code: "INVALID_CONFIGURATION" }));
});

test("the result promise never rejects, even when the write fails", async () => {
  const { files, control } = createPorter({ retry: { attempts: 1 } });

  control.script({ outcome: "fail", code: "UNAUTHORIZED" });

  await expect(
    files.file("note.txt").write(note(), { mode: "create" }).result,
  ).resolves.toMatchObject({
    status: "failed",
    error: { code: "UNAUTHORIZED" },
  });
});

test("a thrown value that is not a PorterError fails as PROVIDER with the error as its cause", async () => {
  const failure = new Error("socket hang up");

  const { custom } = createSessionPorter(async () => {
    throw failure;
  });

  const outcome = await custom
    .file("note.txt")
    .write(note(), { mode: "create" }).result;

  expect(outcome).toMatchObject({
    status: "failed",
    error: { code: "PROVIDER", cause: failure },
  });
});

test("an adapter whose session factory throws fails that write alone", async () => {
  const { custom } = createSessionPorter(
    async () => {
      throw new Error("unreachable");
    },
    { throwOnCreate: true },
  );

  const first = custom.file("first.txt").write(note(), { mode: "create" });
  const second = custom.file("second.txt").write(note(), { mode: "create" });

  expect(await first.result).toMatchObject({
    status: "failed",
    error: { code: "PROVIDER" },
  });
  expect(await second.result).toMatchObject({
    status: "failed",
    error: { code: "PROVIDER" },
  });
});

test("a successful write never aborts its signal, so an adapter's abort cleanup cannot undo it", async () => {
  let aborted = false;

  const { custom } = createSessionPorter(async ({ signal }) => {
    signal.addEventListener("abort", () => {
      aborted = true;
    });

    return { metadata: METADATA };
  });

  await custom.file("note.txt").write(note(), { mode: "create" }).result;

  expect(aborted).toBe(false);
});

test("progress publishes at most once per 100 ms, and never loses the latest sample", async () => {
  const { custom, clock } = createSessionPorter(
    ({ progress }) =>
      new Promise((resolve) => {
        for (let sent = 1; sent <= 10; sent += 1) {
          progress(sent, 10);
        }

        clock.setTimer(() => resolve({ metadata: METADATA }), 500);
      }),
  );

  const transfer = custom.file("note.txt").write(note(), { mode: "create" });
  const published: number[] = [];

  transfer.state.subscribe(() => {
    published.push(transfer.state.get().progress.transferred);
  });

  await flush();
  clock.advance(100);

  expect(published).toEqual([0, 1, 10]);

  clock.advance(400);
  await transfer.result;
});

test("a mode or a source the adapter did not declare is refused UNSUPPORTED before its session is created", async () => {
  let created = 0;

  const porter = new Porter({
    storages: {
      narrow: {
        name: "narrow",
        native: null,
        operations: {
          write: {
            sources: ["bytes"],
            modes: ["upsert"],
            createSession: () => {
              created += 1;

              return { run: async () => ({ metadata: METADATA }) };
            },
          },
        },
      },
    },
    clock: createTestClock(),
  });

  const file = porter.storage("narrow").file("note.txt");
  // @ts-expect-error The adapter enforces no create, so only an untyped caller reaches it.
  const created_ = file.write(note(), { mode: "create" });

  // @ts-expect-error The adapter reads no uri source, so only an untyped caller reaches it.
  const located = file.write(source.uri("file:///note.txt"), {
    mode: "upsert",
  });

  for (const transfer of [created_, located]) {
    expect(await transfer.result).toMatchObject({
      status: "failed",
      effect: "none",
      attempt: 0,
      error: { code: "UNSUPPORTED" },
    });
  }

  expect(created).toBe(0);
  expect(await file.write(note(), { mode: "upsert" }).result).toMatchObject({
    status: "succeeded",
  });
});

test("an effect reported again publishes nothing new", async () => {
  const { custom } = createSessionPorter(async ({ stage, effect }) => {
    stage("transferring");
    effect("unknown");
    effect("unknown");

    return { metadata: METADATA };
  });

  const transfer = custom.file("note.txt").write(note(), { mode: "create" });
  const seen: string[] = [];

  transfer.state.subscribe(() => {
    const state = transfer.state.get();

    seen.push(
      `${state.status}:${state.status === "running" ? state.stage : "-"}:${state.effect}`,
    );
  });
  await transfer.result;

  expect(seen).toEqual([
    "running:preparing:none",
    "running:transferring:none",
    "running:transferring:unknown",
    "succeeded:-:committed",
  ]);
});

test("the published progress never goes back across attempts, though a retry reports fewer bytes", async () => {
  let attempts = 0;

  const { custom, clock } = createSessionPorter(async (context) => {
    attempts += 1;

    if (attempts === 1) {
      context.progress(800, 1_000);

      throw new PorterError({ code: "NETWORK" });
    }

    context.progress(300, 1_000);
    context.progress(900, 1_000);

    return { metadata: METADATA };
  });

  const transfer = custom.file("note.txt").write(note(), { mode: "upsert" });
  const seen: number[] = [];

  transfer.state.subscribe(() => {
    seen.push(transfer.state.get().progress.transferred);
  });
  await flush();
  clock.advance(250);
  await transfer.result;

  expect(seen.slice(1)).toEqual([...seen.slice(1)].sort((a, b) => a - b));
  expect(seen).toContain(800);
  expect(seen).not.toContain(300);
  expect(transfer.state.get().progress).toEqual({
    transferred: 1_000,
    total: 1_000,
  });
});

test("a total the source states stays known when the adapter reports none", async () => {
  const seen: TransferProgress[] = [];

  const { custom } = createSessionPorter(async (context) => {
    context.progress(4, null);

    return { metadata: METADATA };
  });

  const transfer = custom.file("note.txt").write(note(), { mode: "upsert" });

  transfer.state.subscribe(() => {
    seen.push(transfer.state.get().progress);
  });

  expect((await transfer.result).progress).toEqual({
    transferred: 13,
    total: 13,
  });
  expect(seen).toContainEqual({ transferred: 4, total: 13 });
});

test("a success never takes back bytes an earlier attempt reported beyond the last one's total", async () => {
  let attempts = 0;

  const { custom, clock } = createSessionPorter(async (context) => {
    attempts += 1;

    if (attempts === 1) {
      context.progress(200, 213);

      throw new PorterError({ code: "NETWORK" });
    }

    context.progress(13, 13);

    return { metadata: METADATA };
  });

  const transfer = custom.file("note.txt").write(note(), { mode: "upsert" });
  const seen: number[] = [];

  transfer.state.subscribe(() => {
    seen.push(transfer.state.get().progress.transferred);
  });

  await flush();
  clock.advance(1_000);

  expect((await transfer.result).progress).toEqual({
    transferred: 200,
    total: 200,
  });
  expect(seen).toEqual([...seen].sort((left, right) => left - right));
});

test("progress that says the same again keeps the state it has", async () => {
  const contexts: AttemptContext[] = [];

  const { custom, clock } = createSessionPorter((context) => {
    contexts.push(context);

    return new Promise(() => {});
  });

  const transfer = custom.file("note.txt").write(note(), { mode: "upsert" });

  await flush();
  contexts[0]?.progress(5, 13);

  const before = transfer.state.get();

  clock.advance(200);
  contexts[0]?.progress(5, 13);
  contexts[0]?.progress(3, null);

  expect(before.progress.transferred).toBe(5);
  expect(transfer.state.get()).toBe(before);
  transfer.cancel();
});

test("an attempt that only confirms publishes its stage once", async () => {
  let confirmations = 0;

  const { custom, clock } = createSessionPorter(async () => ({
    metadata: METADATA,
    confirm: async () => {
      confirmations += 1;

      if (confirmations === 1) {
        throw new PorterError({ code: "NETWORK" });
      }

      return METADATA;
    },
  }));

  const transfer = custom.file("note.txt").write(note(), { mode: "create" });
  const seen: string[] = [];

  transfer.state.subscribe(() => {
    const state = transfer.state.get();

    seen.push(
      `${state.attempt}:${state.status}:${state.status === "running" ? state.stage : "-"}:${state.effect}`,
    );
  });

  await flush();
  clock.advance(1_000);
  await transfer.result;

  expect(seen).toEqual([
    "1:running:preparing:none",
    "1:running:finalizing:committed",
    "1:retrying:-:committed",
    "1:queued:-:committed",
    "2:running:finalizing:committed",
    "2:succeeded:-:committed",
  ]);
});
