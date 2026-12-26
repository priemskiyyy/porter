import { expect, test } from "vitest";

import {
  METADATA,
  createPorter,
  createSessionPorter,
  flush,
  note,
} from "src/utils/porter.fixture";
import { PorterError } from "src/utils/PorterError";

test("cancelling a queued write ends it at once with no effect and no provider call", async () => {
  const { files, control } = createPorter();
  const transfer = files.file("note.txt").write(note(), { mode: "create" });

  transfer.cancel();

  expect(transfer.state.get()).toMatchObject({
    status: "cancelled",
    effect: "none",
  });
  expect(await transfer.result).toBe(transfer.state.get());

  await flush();

  expect(control.calls()).toEqual([]);
});

test("cancelling a running write aborts the provider's work and keeps the effect it reached", async () => {
  const { custom } = createSessionPorter(
    ({ signal, effect }) =>
      new Promise((_, reject) => {
        effect("unknown");
        signal.addEventListener("abort", () => reject(new Error("aborted")));
      }),
  );

  const transfer = custom.file("note.txt").write(note(), { mode: "create" });

  await flush();
  transfer.cancel();

  expect(transfer.state.get()).toMatchObject({
    status: "cancelled",
    effect: "unknown",
  });
});

test("cancelling a waiting retry ends it and cancels its timer", async () => {
  const { files, control, clock } = createPorter();

  control.script({ outcome: "fail", code: "NETWORK" });

  const transfer = files.file("note.txt").write(note(), { mode: "create" });

  await flush();
  transfer.cancel();

  expect(transfer.state.get().status).toBe("cancelled");
  expect(clock.pending()).toBe(0);
  expect(control.sessions()).toBe(0);
});

test("cancelling twice, or after the end, changes nothing", async () => {
  const { files } = createPorter();
  const transfer = files.file("note.txt").write(note(), { mode: "create" });
  const outcome = await transfer.result;

  transfer.cancel();
  transfer.cancel();

  expect(transfer.state.get()).toBe(outcome);
});

test("an aborted signal cancels the write", async () => {
  const { files, control } = createPorter();
  const controller = new AbortController();

  control.script({ outcome: "hold" });

  const transfer = files
    .file("note.txt")
    .write(note(), { mode: "create", signal: controller.signal });

  await flush();
  controller.abort();

  expect(transfer.state.get().status).toBe("cancelled");
});

test("a signal aborted before the write never reaches the provider", async () => {
  const { files, control } = createPorter();
  const controller = new AbortController();

  controller.abort();

  const outcome = await files
    .file("note.txt")
    .write(note(), { mode: "create", signal: controller.signal }).result;

  expect(outcome).toMatchObject({ status: "cancelled", effect: "none" });
  expect(control.calls()).toEqual([]);
});

test("the deadline covers the queue and every retry, and fails with TIMEOUT", async () => {
  const { files, control, clock } = createPorter();

  control.script({ outcome: "fail", code: "NETWORK" });

  const transfer = files
    .file("note.txt")
    .write(note(), { mode: "create", timeout: 200 });

  await flush();

  expect(transfer.state.get().status).toBe("retrying");

  clock.advance(200);

  expect(transfer.state.get()).toMatchObject({
    status: "failed",
    error: { code: "TIMEOUT" },
  });
});

test("a transfer that ended while its attempt was in flight keeps its slot until the attempt settles", async () => {
  const { files, control } = createPorter({ limits: { concurrency: 1 } });

  control.script({ outcome: "hold", ignoreAbort: true });

  const first = files.file("first.txt").write(note(), { mode: "create" });
  const second = files.file("second.txt").write(note(), { mode: "create" });

  await flush();
  first.cancel();
  await flush();

  expect(second.state.get().status).toBe("queued");

  control.held()[0]?.release();

  expect(await second.result).toMatchObject({ status: "succeeded" });
});

test("a session is disposed only after its in-flight attempt settled", async () => {
  const events: string[] = [];

  const { custom } = createSessionPorter(
    () =>
      new Promise((resolve) => {
        setTimeout(() => {
          events.push("settled");
          resolve({ metadata: METADATA });
        }, 5);
      }),
    {
      dispose: () => {
        events.push("disposed");
      },
    },
  );

  const transfer = custom.file("note.txt").write(note(), { mode: "create" });

  await flush();
  transfer.cancel();

  expect(events).toEqual([]);

  await new Promise((resolve) => setTimeout(resolve, 10));

  expect(events).toEqual(["settled", "disposed"]);
});

test("an answer that arrives after the transfer ended changes nothing", async () => {
  const { files, control } = createPorter();

  control.script({ outcome: "hold", ignoreAbort: true });

  const transfer = files.file("note.txt").write(note(), { mode: "create" });

  await flush();
  transfer.cancel();

  const cancelled = transfer.state.get();

  control.held()[0]?.release();
  await flush();

  expect(transfer.state.get()).toBe(cancelled);
});

test("a callback from an earlier attempt cannot move a later one", async () => {
  const contexts: Array<{
    progress: (sent: number, total: number | null) => void;
  }> = [];

  const { custom, clock } = createSessionPorter(async (context) => {
    contexts.push(context);

    if (contexts.length === 1) {
      throw new PorterError({ code: "NETWORK" });
    }

    return new Promise(() => {});
  });

  const transfer = custom.file("note.txt").write(note(), { mode: "create" });

  await flush();
  clock.advance(250);
  await flush();

  contexts[0]?.progress(999, 999);

  expect(transfer.state.get()).toMatchObject({
    status: "running",
    attempt: 2,
    progress: { transferred: 0 },
  });
  transfer.cancel();
});

test("a session whose disposal fails reports cleanup-failed and nothing else changes", async () => {
  const { custom, porter } = createSessionPorter(
    async () => ({ metadata: METADATA }),
    {
      dispose: async () => {
        throw new Error("cleanup");
      },
    },
  );

  const types: string[] = [];

  porter.diagnostics.events.subscribe((event) => {
    types.push(event.type);
  });

  const outcome = await custom
    .file("note.txt")
    .write(note(), { mode: "create" }).result;

  await flush();

  expect(outcome.status).toBe("succeeded");
  expect(types).toContain("cleanup-failed");
});

test("no timer outlives a transfer that ended", async () => {
  const { files, clock } = createPorter();

  await files
    .file("note.txt")
    .write(note(), { mode: "create", timeout: 60_000 }).result;

  expect(clock.pending()).toBe(0);
});

test("the deadline covers the wait in the queue", async () => {
  const { files, control, clock } = createPorter({
    limits: { concurrency: 1 },
  });

  control.script({ outcome: "hold" });

  const running = files.file("a.txt").write(note(), { mode: "create" });

  const waiting = files
    .file("b.txt")
    .write(note(), { mode: "create", timeout: 100 });

  await flush();
  clock.advance(100);

  expect(waiting.state.get()).toMatchObject({
    status: "failed",
    attempt: 0,
    effect: "none",
    error: { code: "TIMEOUT" },
  });
  expect(control.calls()).toEqual(["write:a.txt"]);

  running.cancel();
});

test("the deadline covers a running attempt and keeps the effect it reached", async () => {
  const { files, control, clock } = createPorter();

  control.script({ outcome: "hold" });

  const transfer = files
    .file("note.txt")
    .write(note(), { mode: "create", timeout: 100 });

  await flush();
  clock.advance(100);

  expect(transfer.state.get()).toMatchObject({
    status: "failed",
    attempt: 1,
    error: { code: "TIMEOUT" },
  });
});

test("a deadline that passes while the confirmation runs fails TIMEOUT and keeps the commit", async () => {
  const { custom, clock } = createSessionPorter(async () => ({
    metadata: METADATA,
    confirm: () => new Promise(() => {}),
  }));

  const transfer = custom
    .file("note.txt")
    .write(note(), { mode: "create", timeout: 100 });

  await flush();
  clock.advance(100);

  expect(transfer.state.get()).toMatchObject({
    status: "failed",
    effect: "committed",
    error: { code: "TIMEOUT" },
  });
});
