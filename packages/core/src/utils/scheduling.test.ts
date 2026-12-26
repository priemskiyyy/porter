import type { Transfer } from "src/types/Transfer";
import { Porter } from "src/utils/Porter";
import { createPorter, flush, note } from "src/utils/porter.fixture";
import { expect, test } from "vitest";

test("no more writes run at once than the concurrency allows, in the order asked", async () => {
  const { files, control } = createPorter({ limits: { concurrency: 2 } });

  control.script({ outcome: "hold" }, { outcome: "hold" }, { outcome: "hold" });

  const transfers = ["a", "b", "c"].map((name) =>
    files.file(`${name}.txt`).write(note(), { mode: "create" }),
  );

  await flush();

  expect(transfers.map((transfer) => transfer.state.get().status)).toEqual([
    "running",
    "running",
    "queued",
  ]);

  control.held()[0]?.release();
  await transfers[0]?.result;
  await flush();

  expect(control.held().map((held) => held.key)).toEqual(["b.txt", "c.txt"]);

  for (const held of control.held()) {
    held.release();
  }
});

test("a write beyond the queue's capacity fails with QUEUE_FULL", async () => {
  const { files, control } = createPorter({
    limits: { concurrency: 1, queue: 1 },
  });

  control.script({ outcome: "hold" });

  const running = files.file("a.txt").write(note(), { mode: "create" });

  await flush();

  const waiting = files.file("b.txt").write(note(), { mode: "create" });
  const refused = files.file("c.txt").write(note(), { mode: "create" });

  await flush();

  expect(waiting.state.get().status).toBe("queued");
  expect(refused.state.get()).toMatchObject({
    status: "failed",
    error: { code: "QUEUE_FULL" },
  });

  running.cancel();
  waiting.cancel();
});

test("a burst of writes counts the slots free for it, so none that fits is refused", async () => {
  const { files, control } = createPorter({
    limits: { concurrency: 1, queue: 1 },
  });

  control.script({ outcome: "hold" }, { outcome: "hold" });

  const [running, waiting, refused] = ["a", "b", "c"].map((name) =>
    files.file(`${name}.txt`).write(note(), { mode: "create" }),
  );

  await flush();

  expect(running?.state.get().status).toBe("running");
  expect(waiting?.state.get().status).toBe("queued");
  expect(refused?.state.get()).toMatchObject({
    status: "failed",
    error: { code: "QUEUE_FULL" },
  });

  running?.cancel();
  waiting?.cancel();
});

test("a queue of zero runs what a free slot takes and refuses only what would wait", async () => {
  const { files, control } = createPorter({
    limits: { concurrency: 1, queue: 0 },
  });

  control.script({ outcome: "hold" });

  const running = files.file("a.txt").write(note(), { mode: "create" });
  const refused = files.file("b.txt").write(note(), { mode: "create" });

  await flush();

  expect(running.state.get().status).toBe("running");
  expect(refused.state.get()).toMatchObject({
    status: "failed",
    error: { code: "QUEUE_FULL" },
  });

  running.cancel();
});

test("reads never wait for a write slot", async () => {
  const { files, control } = createPorter({ limits: { concurrency: 1 } });

  control.seed("other.txt", new Uint8Array([1]));
  control.script({ outcome: "hold" });

  const running = files.file("a.txt").write(note(), { mode: "create" });

  await flush();

  expect(await files.file("other.txt").stat()).toMatchObject({
    status: "found",
  });

  running.cancel();
});

test("a retry delay longer than a timer can hold throws INVALID_CONFIGURATION", () => {
  for (const delay of [{ base: 2 ** 31 }, { maximum: 2 ** 31 }]) {
    expect(() => new Porter({ storages: {}, retry: { delay } })).toThrow(
      expect.objectContaining({ code: "INVALID_CONFIGURATION" }),
    );
  }
});

test("an invalid limit throws INVALID_CONFIGURATION", () => {
  expect(() => createPorter({ limits: { concurrency: 0 } })).toThrow(
    expect.objectContaining({ code: "INVALID_CONFIGURATION" }),
  );
  expect(() => createPorter({ retry: { attempts: 1.5 } })).toThrow(
    expect.objectContaining({ code: "INVALID_CONFIGURATION" }),
  );
});

test("a write asked for as the last one ends takes its slot, also when nothing may wait", async () => {
  const { files } = createPorter({ limits: { concurrency: 1, queue: 0 } });

  const first = await files.file("a.txt").write(note(), { mode: "create" })
    .result;

  const second = await files.file("b.txt").write(note(), { mode: "create" })
    .result;

  expect([first.status, second.status]).toEqual(["succeeded", "succeeded"]);
});

test("a write asked for as another one begins to wait for its retry takes its slot, also when nothing may wait", async () => {
  const { files, control } = createPorter({
    limits: { concurrency: 1, queue: 0 },
  });

  control.script({ outcome: "fail", code: "NETWORK" });

  const failing = files.file("a.txt").write(note(), { mode: "upsert" });
  const others: Transfer[] = [];

  failing.state.subscribe(() => {
    if (failing.state.get().status === "retrying") {
      others.push(files.file("b.txt").write(note(), { mode: "create" }));
    }
  });

  await flush();

  expect(others.map(({ state }) => state.get().status)).toEqual(["succeeded"]);
  failing.cancel();
});
