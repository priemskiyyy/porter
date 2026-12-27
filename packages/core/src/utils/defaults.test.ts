import type { PorterErrorCode } from "src/types/PorterErrorCode";
import { RETRYABLE_ERRORS } from "src/utils/constants/errors";
import { createPorter, flush, note } from "src/utils/porter.fixture";
import { expect, test } from "vitest";

test("three writes run at once by default, and the rest wait", async () => {
  const { files, control } = createPorter();

  control.script(
    { outcome: "hold" },
    { outcome: "hold" },
    { outcome: "hold" },
    { outcome: "hold" },
  );

  const transfers = ["a", "b", "c", "d"].map((name) =>
    files.file(`${name}.txt`).write(note(), { mode: "create" }),
  );

  await flush();

  expect(transfers.map((transfer) => transfer.state.get().status)).toEqual([
    "running",
    "running",
    "running",
    "queued",
  ]);

  for (const transfer of transfers) {
    transfer.cancel();
  }
});

test("a thousand writes wait by default, and the next one fails with QUEUE_FULL", async () => {
  const { files, control, porter } = createPorter();

  control.script({ outcome: "hold" }, { outcome: "hold" }, { outcome: "hold" });

  const transfers = Array.from({ length: 1_004 }, (_, index) =>
    files.file(`${index}.txt`).write(note(), { mode: "create" }),
  );

  await flush();

  expect(porter.diagnostics.get().queue).toEqual({
    running: 3,
    waiting: 1_000,
  });
  expect(transfers.at(-1)?.state.get()).toMatchObject({
    status: "failed",
    error: { code: "QUEUE_FULL" },
  });

  porter.dispose();
});

test("fifty ended transfers stay listed by default", async () => {
  const { files, porter } = createPorter();

  for (let index = 0; index < 60; index += 1) {
    await files.file(`${index}.txt`).write(note(), { mode: "create" }).result;
  }

  expect(porter.transfers.get()).toHaveLength(50);
  expect(porter.transfers.get()[0]?.key).toBe("10.txt");
});

test("a write gets three attempts by default", async () => {
  const { files, control, clock } = createPorter();

  control.script(
    { outcome: "fail", code: "NETWORK" },
    { outcome: "fail", code: "NETWORK" },
    { outcome: "fail", code: "NETWORK" },
    { outcome: "fail", code: "NETWORK" },
  );

  const transfer = files.file("note.txt").write(note(), { mode: "create" });

  for (let wait = 0; wait < 3; wait += 1) {
    await flush();
    clock.advance(30_000);
  }

  expect(await transfer.result).toMatchObject({
    status: "failed",
    attempt: 3,
  });
  expect(control.calls()).toHaveLength(3);
});

test("the default backoff doubles from 500 ms and never waits more than 30 s", async () => {
  const { files, control, clock } = createPorter({
    retry: { attempts: 9 },
    clock: { random: () => 1 },
  });

  for (let index = 0; index < 8; index += 1) {
    control.script({ outcome: "fail", code: "NETWORK" });
  }

  const transfer = files.file("note.txt").write(note(), { mode: "create" });
  const waits: number[] = [];

  transfer.state.subscribe(() => {
    const state = transfer.state.get();

    if (state.status === "retrying") {
      waits.push(state.next.at - clock.now());
    }
  });

  for (let wait = 0; wait < 8; wait += 1) {
    await flush();
    clock.advance(30_000);
  }

  // Compared before the transfer is awaited: with a longer wait it never ends.
  expect(waits).toEqual([
    500, 1_000, 2_000, 4_000, 8_000, 16_000, 30_000, 30_000,
  ]);
  await transfer.result;
});

test("a Retry-After equal to the delay maximum is waited for, and one above it ends the transfer", async () => {
  const { files, control } = createPorter({
    retry: { delay: { maximum: 5_000 } },
  });

  control.script(
    { outcome: "fail", code: "RATE_LIMITED", retryAfter: 5_000 },
    { outcome: "fail", code: "RATE_LIMITED", retryAfter: 5_001 },
  );

  const waiting = files.file("a.txt").write(note(), { mode: "create" });
  const refused = files.file("b.txt").write(note(), { mode: "create" });

  await flush();

  expect(waiting.state.get()).toMatchObject({
    status: "retrying",
    next: { at: 5_000 },
  });
  expect(refused.state.get()).toMatchObject({
    status: "failed",
    error: { code: "RATE_LIMITED" },
  });

  waiting.cancel();
});

test("a failure is retried exactly when its code is retryable", async () => {
  const codes = Object.keys(RETRYABLE_ERRORS).filter(
    (code): code is PorterErrorCode => Object.hasOwn(RETRYABLE_ERRORS, code),
  );

  for (const code of codes) {
    const { files, control } = createPorter();

    control.script({ outcome: "fail", code });

    const transfer = files.file("note.txt").write(note(), { mode: "create" });

    await flush();

    expect([code, transfer.state.get().status]).toEqual([
      code,
      RETRYABLE_ERRORS[code] ? "retrying" : "failed",
    ]);

    transfer.cancel();
  }
});

test("a retry wait ends with the write back in the queue", async () => {
  const { files, control, clock } = createPorter();

  control.script({ outcome: "fail", code: "NETWORK" });

  const transfer = files.file("note.txt").write(note(), { mode: "create" });
  const seen: string[] = [];

  transfer.state.subscribe(() => {
    const { status } = transfer.state.get();

    if (seen.at(-1) !== status) {
      seen.push(status);
    }
  });
  await flush();
  clock.advance(250);
  await transfer.result;

  expect(seen).toEqual([
    "running",
    "retrying",
    "queued",
    "running",
    "succeeded",
  ]);
});

test("constructing a Porter, opening a storage and subscribing call the provider nothing", async () => {
  const { porter, control } = createPorter();

  porter.diagnostics.subscribe(() => {});
  porter.diagnostics.events.subscribe(() => {});
  porter.transfers.subscribe(() => {});
  porter.diagnostics.get();
  porter.storage("files").scope("albums").file("cat.jpg");
  await flush();

  expect(control.calls()).toEqual([]);
  expect(control.sessions()).toBe(0);
});
