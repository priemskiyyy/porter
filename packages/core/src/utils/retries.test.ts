import type { AttemptContext } from "src/types/AttemptContext";
import type { FileMetadata } from "src/types/FileMetadata";
import { createDeferred } from "src/utils/common/createDeferred";
import { source } from "src/utils/source";
import { createTestClock } from "src/mock/createTestClock";
import { createMockStorage } from "src/mock/createMockStorage";
import type { PorterClock } from "src/types/PorterClock";
import { Porter } from "src/utils/Porter";
import {
  METADATA,
  createPorter,
  createSessionPorter,
  flush,
  note,
} from "src/utils/porter.fixture";
import { PorterError } from "src/utils/PorterError";
import { expect, test } from "vitest";

test("a retryable failure with no effect is retried after its backoff", async () => {
  const { files, control, clock } = createPorter();

  control.script({ outcome: "fail", code: "NETWORK" });

  const transfer = files.file("note.txt").write(note(), { mode: "create" });

  await flush();

  expect(transfer.state.get()).toMatchObject({
    status: "retrying",
    attempt: 1,
    error: { code: "NETWORK" },
    // Half of the 500 ms base: the test clock answers 0.5 for jitter.
    next: { at: 250 },
  });

  clock.advance(250);

  const outcome = await transfer.result;

  expect(outcome).toMatchObject({ status: "succeeded", attempt: 2 });
  expect(control.calls()).toEqual(["write:note.txt", "write:note.txt"]);
});

test("the retry fires from its own timer, whatever the monotonic clock reads", async () => {
  let attempts = 0;

  const { custom, clock } = createSessionPorter(async () => {
    attempts += 1;

    if (attempts === 1) {
      throw new PorterError({ code: "UNAVAILABLE" });
    }

    return { metadata: METADATA };
  });

  const transfer = custom.file("note.txt").write(note(), { mode: "create" });

  await flush();
  // A timer firing early by a fraction of a millisecond once left a retry waiting forever.
  clock.advance(250);

  expect(await transfer.result).toMatchObject({
    status: "succeeded",
    attempt: 2,
  });
});

test("the backoff doubles per attempt up to its maximum, with full jitter", async () => {
  const { files, control, clock } = createPorter({
    retry: { attempts: 4, delay: { base: 100, maximum: 300 } },
    clock: { random: () => 1 },
  });

  control.script(
    { outcome: "fail", code: "NETWORK" },
    { outcome: "fail", code: "NETWORK" },
    { outcome: "fail", code: "NETWORK" },
  );

  const transfer = files.file("note.txt").write(note(), { mode: "create" });
  const waits: number[] = [];

  transfer.state.subscribe(() => {
    const state = transfer.state.get();

    if (state.status === "retrying") {
      waits.push(state.next.at - clock.now());
    }
  });

  for (const delay of [100, 200, 300]) {
    await flush();
    clock.advance(delay);
  }

  expect(await transfer.result).toMatchObject({
    status: "succeeded",
    attempt: 4,
  });
  expect(waits).toEqual([100, 200, 300]);
});

test("a provider's retry-after replaces the backoff", async () => {
  const { files, control, clock } = createPorter();

  control.script({ outcome: "fail", code: "RATE_LIMITED", retryAfter: 5_000 });

  const transfer = files.file("note.txt").write(note(), { mode: "create" });

  await flush();

  expect(transfer.state.get()).toMatchObject({
    status: "retrying",
    next: { at: 5_000 },
  });

  clock.advance(4_999);
  await flush();

  expect(transfer.state.get().status).toBe("retrying");

  clock.advance(1);

  expect(await transfer.result).toMatchObject({ status: "succeeded" });
});

test("a retry-after of zero never skips the backoff", async () => {
  const { files, control } = createPorter();

  control.script({ outcome: "fail", code: "RATE_LIMITED", retryAfter: 0 });

  const transfer = files.file("note.txt").write(note(), { mode: "create" });

  await flush();

  expect(transfer.state.get()).toMatchObject({
    status: "retrying",
    next: { at: 250 },
  });
});

test("a retry-after longer than the longest delay allowed ends the transfer instead of parking it", async () => {
  const { files, control } = createPorter({
    retry: { delay: { maximum: 4_000 } },
  });

  control.script({
    outcome: "fail",
    code: "RATE_LIMITED",
    retryAfter: 60_000,
  });

  const transfer = files.file("note.txt").write(note(), { mode: "create" });

  expect(await transfer.result).toMatchObject({
    status: "failed",
    attempt: 1,
    error: { code: "RATE_LIMITED", retryAfter: 60_000 },
  });
});

test("the last allowed attempt's failure ends the transfer", async () => {
  const { files, control, clock } = createPorter({ retry: { attempts: 2 } });

  control.script(
    { outcome: "fail", code: "NETWORK" },
    { outcome: "fail", code: "NETWORK" },
  );

  const transfer = files.file("note.txt").write(note(), { mode: "create" });

  await flush();
  clock.advance(250);

  expect(await transfer.result).toMatchObject({
    status: "failed",
    attempt: 2,
    error: { code: "NETWORK" },
  });
});

test("a failure no attempt can get past is never retried", async () => {
  const { files, control } = createPorter();

  control.script({ outcome: "fail", code: "UNAUTHORIZED" });

  expect(
    await files.file("note.txt").write(note(), { mode: "create" }).result,
  ).toMatchObject({
    status: "failed",
    attempt: 1,
    error: { code: "UNAUTHORIZED" },
  });
});

test("a create whose bytes may have arrived is never replayed", async () => {
  const { files, control } = createPorter();

  control.script({ outcome: "fail", code: "NETWORK", effect: "unknown" });

  const outcome = await files.file("note.txt").write(note(), { mode: "create" })
    .result;

  expect(outcome).toMatchObject({
    status: "failed",
    effect: "unknown",
    attempt: 1,
  });
  expect(control.calls()).toEqual(["write:note.txt"]);
});

test("an upsert whose bytes may have arrived is replayed", async () => {
  const { files, control, clock } = createPorter();

  control.script({ outcome: "fail", code: "NETWORK", effect: "unknown" });

  const transfer = files.file("note.txt").write(note(), { mode: "upsert" });

  await flush();
  clock.advance(250);

  expect(await transfer.result).toMatchObject({
    status: "succeeded",
    attempt: 2,
    effect: "committed",
  });
});

test("a confirmation that fails after the commit is retried on its own, and the file is never sent again", async () => {
  let sends = 0;
  let confirms = 0;

  const confirmed = { ...METADATA, custom: { confirmed: "yes" } };

  const { custom, clock, created } = createSessionPorter(async ({ effect }) => {
    sends += 1;
    effect("unknown");

    return {
      metadata: METADATA,
      confirm: async () => {
        confirms += 1;

        if (confirms === 1) {
          throw new PorterError({ code: "NETWORK" });
        }

        return confirmed;
      },
    };
  });

  const transfer = custom.file("note.txt").write(note(), { mode: "create" });

  await flush();

  expect(transfer.state.get()).toMatchObject({
    status: "retrying",
    effect: "committed",
  });

  clock.advance(250);

  expect(await transfer.result).toMatchObject({
    status: "succeeded",
    attempt: 2,
    result: { completion: "application", metadata: confirmed },
  });
  expect([sends, confirms, created()]).toEqual([1, 2, 1]);
});

test("a committed write without a confirmation succeeds as the provider's, and one with it as the application's", async () => {
  const provider = createSessionPorter(async () => ({ metadata: METADATA }));

  const application = createSessionPorter(async () => ({
    metadata: METADATA,
    confirm: async () => METADATA,
  }));

  const [committed, confirmed] = await Promise.all([
    provider.custom.file("a.txt").write(note(), { mode: "create" }).result,
    application.custom.file("b.txt").write(note(), { mode: "create" }).result,
  ]);

  expect(committed).toMatchObject({
    status: "succeeded",
    effect: "committed",
    result: { completion: "provider" },
  });
  expect(confirmed).toMatchObject({
    status: "succeeded",
    effect: "committed",
    result: { completion: "application" },
  });
});

test("a retry releases its slot while it waits, so the next write runs", async () => {
  const { files, control } = createPorter({ limits: { concurrency: 1 } });

  control.script({ outcome: "fail", code: "NETWORK" });

  const first = files.file("first.txt").write(note(), { mode: "create" });
  const second = files.file("second.txt").write(note(), { mode: "create" });

  await flush();

  expect(first.state.get().status).toBe("retrying");
  expect(await second.result).toMatchObject({ status: "succeeded" });
});

test("a waiting retry goes back to the front of the queue", async () => {
  const { files, control, clock } = createPorter({
    limits: { concurrency: 1 },
  });

  control.script({ outcome: "fail", code: "NETWORK" }, { outcome: "hold" });

  const first = files.file("first.txt").write(note(), { mode: "create" });
  const second = files.file("second.txt").write(note(), { mode: "create" });
  const third = files.file("third.txt").write(note(), { mode: "create" });

  await flush();

  expect(first.state.get().status).toBe("retrying");
  expect(second.state.get().status).toBe("running");

  clock.advance(250);
  control.held()[0]?.release();
  await Promise.all([first.result, second.result, third.result]);

  expect(control.calls()).toEqual([
    "write:first.txt",
    "write:second.txt",
    "write:first.txt",
    "write:third.txt",
  ]);
});

test("a commit is never taken back by a report that arrives while it is confirmed", async () => {
  let release = () => {};

  const { custom } = createSessionPorter(async ({ effect }) => ({
    metadata: METADATA,
    confirm: () =>
      new Promise((resolve) => {
        effect("none");
        release = () => resolve(METADATA);
      }),
  }));

  const transfer = custom.file("note.txt").write(note(), { mode: "create" });

  await flush();

  expect(transfer.state.get()).toMatchObject({
    status: "running",
    stage: "finalizing",
    effect: "committed",
  });

  release();

  expect(await transfer.result).toMatchObject({
    status: "succeeded",
    effect: "committed",
  });
});

test("a provider's definite refusal after bytes left sets the effect back to none", async () => {
  const { custom } = createSessionPorter(async ({ effect }) => {
    effect("unknown");
    effect("none");

    throw new PorterError({ code: "UNAUTHORIZED" });
  });

  expect(
    await custom.file("note.txt").write(note(), { mode: "create" }).result,
  ).toMatchObject({
    status: "failed",
    effect: "none",
  });
});

test("a refusal in a later attempt never clears the unknown effect an earlier attempt left", async () => {
  let attempts = 0;

  const { custom, clock } = createSessionPorter(async ({ effect }) => {
    attempts += 1;
    effect("unknown");

    if (attempts === 1) {
      throw new PorterError({ code: "NETWORK" });
    }

    effect("none");

    throw new PorterError({ code: "UNAUTHORIZED" });
  });

  const transfer = custom.file("note.txt").write(note(), { mode: "upsert" });

  await flush();
  clock.advance(250);

  expect(await transfer.result).toMatchObject({
    status: "failed",
    attempt: 2,
    effect: "unknown",
    error: { code: "UNAUTHORIZED" },
  });
});

test("a PorterError from another copy of the core keeps its code, its Retry-After and its cause", async () => {
  let attempts = 0;

  const foreign = Object.assign(new Error("Another copy."), {
    name: "PorterError",
    code: "RATE_LIMITED",
    retryAfter: 1_500,
  });

  const { custom, clock } = createSessionPorter(async () => {
    attempts += 1;

    if (attempts === 1) {
      throw foreign;
    }

    return { metadata: METADATA };
  });

  const transfer = custom.file("note.txt").write(note(), { mode: "create" });

  await flush();

  expect(transfer.state.get()).toMatchObject({
    status: "retrying",
    next: { at: 1_500 },
    error: { code: "RATE_LIMITED", retryAfter: 1_500, cause: foreign },
  });

  clock.advance(1_500);

  expect(await transfer.result).toMatchObject({
    status: "succeeded",
    attempt: 2,
  });
});

test("a thrown object that only looks like a PorterError with an unknown code is a PROVIDER failure", async () => {
  const lookalike = Object.assign(new Error("Not ours."), {
    name: "PorterError",
    code: "constructor",
  });

  const { custom } = createSessionPorter(async () => {
    throw lookalike;
  });

  expect(
    await custom.file("note.txt").write(note(), { mode: "create" }).result,
  ).toMatchObject({ status: "failed", error: { code: "PROVIDER" } });
});

test("a clock written as a class keeps its own state when a retry asks it for its jitter", async () => {
  const inner = createTestClock();

  class SeededClock implements PorterClock {
    #seed = 0.5;

    now = inner.now;
    monotonic = inner.monotonic;
    setTimer = inner.setTimer;

    random() {
      return this.#seed;
    }
  }

  const { storage, control } = createMockStorage();

  const porter = new Porter({
    storages: { files: storage },
    clock: new SeededClock(),
  });

  control.script({ outcome: "fail", code: "NETWORK" });

  const transfer = porter
    .storage("files")
    .file("note.txt")
    .write(note(), { mode: "create" });

  await flush();

  expect(transfer.state.get()).toMatchObject({
    status: "retrying",
    next: { at: inner.now() + 250 },
  });
  transfer.cancel();
});

test("a report that arrives while the commit is confirmed neither leaves the finalizing stage nor fails the stored file", async () => {
  const contexts: AttemptContext[] = [];
  const confirmation = createDeferred<FileMetadata>();

  const { custom } = createSessionPorter(async (context) => {
    contexts.push(context);
    context.stage("transferring");

    return { metadata: METADATA, confirm: () => confirmation.promise };
  });

  const transfer = custom
    .file("clip.mov")
    .write(source.uri("file:///clip.mov"), {
      mode: "create",
      validation: { size: { maximum: 10 } },
    });

  await flush();

  const confirming = transfer.state.get();

  contexts[0]?.stage("transferring");
  contexts[0]?.progress(12, null);

  expect(transfer.state.get()).toBe(confirming);
  expect(confirming).toMatchObject({ status: "running", stage: "finalizing" });

  confirmation.resolve(METADATA);
  expect(await transfer.result).toMatchObject({ status: "succeeded" });
});
