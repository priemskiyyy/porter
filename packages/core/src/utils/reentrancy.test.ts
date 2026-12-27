import { getEventListeners } from "node:events";
import { createTestClock } from "src/mock/createTestClock";
import type { PorterDiagnosticEvent } from "src/types/PorterDiagnosticEvent";
import type { TransferState } from "src/types/TransferState";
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

const record = (
  subscribe: (listener: (event: PorterDiagnosticEvent) => void) => () => void,
  react: (event: PorterDiagnosticEvent) => void = () => {},
) => {
  const types: string[] = [];

  subscribe((event) => {
    types.push(event.type);
    react(event);
  });

  return types;
};

const statuses = (transfer: { state: { get: () => TransferState } }) => {
  const seen: string[] = [];

  return {
    seen,
    watch: (
      subscribe: (listener: () => void) => () => void,
      react: () => void = () => {},
    ) => {
      subscribe(() => {
        const status = transfer.state.get().status;

        if (seen.at(-1) !== status) {
          seen.push(status);
        }

        react();
      });
    },
  };
};

test("a transfer that a diagnostics subscriber cancels as it enters the queue never runs, and its session is disposed once", async () => {
  const { porter, files, control } = createPorter();

  let cancel = () => {};

  porter.diagnostics.subscribe(() => {
    if (porter.diagnostics.get().queue.waiting === 1) {
      cancel();
    }
  });

  const transfer = files.file("note.txt").write(note(), { mode: "create" });

  cancel = () => transfer.cancel();
  await flush();

  expect(transfer.state.get()).toMatchObject({
    status: "cancelled",
    attempt: 0,
    effect: "none",
  });
  expect(control.calls()).toEqual([]);
  expect(control.sessions()).toBe(0);
  expect(porter.diagnostics.get().queue).toEqual({ running: 0, waiting: 0 });
});

test("a transfer that a diagnostics subscriber cancels as the queue starts its job never runs, and stays cancelled", async () => {
  const { porter, files, control } = createPorter();

  let cancel = () => {};

  const transfer = files.file("note.txt").write(note(), { mode: "create" });

  cancel = () => transfer.cancel();

  porter.diagnostics.subscribe(() => {
    if (
      porter.diagnostics.get().queue.running === 1 &&
      transfer.state.get().status === "queued"
    ) {
      cancel();
    }
  });
  await flush();

  expect(transfer.state.get()).toMatchObject({
    status: "cancelled",
    attempt: 0,
  });
  expect(control.calls()).toEqual([]);
  expect(control.sessions()).toBe(0);
  expect(porter.diagnostics.get().queue).toEqual({ running: 0, waiting: 0 });
});

test("a transfer that a diagnostics subscriber cancels as its retry re-enters the queue stays cancelled and runs nothing more", async () => {
  const { porter, files, control, clock } = createPorter();

  control.script({ outcome: "fail", code: "NETWORK" });

  const transfer = files.file("note.txt").write(note(), { mode: "create" });

  await flush();

  expect(transfer.state.get().status).toBe("retrying");

  porter.diagnostics.subscribe(() => {
    if (porter.diagnostics.get().queue.waiting === 1) {
      transfer.cancel();
    }
  });
  clock.advance(250);
  await flush();

  expect(transfer.state.get()).toMatchObject({ status: "cancelled" });
  expect(control.calls()).toEqual(["write:note.txt"]);
  expect(control.sessions()).toBe(0);
  expect(porter.diagnostics.get().queue).toEqual({ running: 0, waiting: 0 });
});

test("disposing from the queueing event ends the transfer after that event, and nothing more is announced", async () => {
  const { porter, files, control } = createPorter();

  const types = record(porter.diagnostics.events.subscribe, (event) => {
    if (event.type === "transfer-queued") {
      porter.dispose();
    }
  });

  const transfer = files.file("note.txt").write(note(), { mode: "create" });

  await flush();

  expect(transfer.state.get().status).toBe("cancelled");
  expect(types).toEqual([
    "transfer-queued",
    "transfer-cancelled",
    "porter-disposed",
  ]);
  expect(control.calls()).toEqual([]);
});

test("a listener of the list that cancels a transfer before it starts leaves no timer and no listener, and its events begin with the queueing", async () => {
  const { porter, files, clock } = createPorter();
  const controller = new AbortController();
  const types = record(porter.diagnostics.events.subscribe);

  porter.transfers.subscribe(() => {
    porter.transfers.get().at(-1)?.cancel();
  });

  const transfer = files.file("note.txt").write(note(), {
    mode: "create",
    timeout: 1_000,
    signal: controller.signal,
  });

  await flush();

  expect(transfer.state.get()).toMatchObject({
    status: "cancelled",
    attempt: 0,
  });
  expect(types).toEqual(["transfer-queued", "transfer-cancelled"]);
  expect(clock.pending()).toBe(0);
  expect(getEventListeners(controller.signal, "abort")).toHaveLength(0);
});

test("a listener that cancels on attempt-started leaves the terminal state standing, and the attempt never runs", async () => {
  const { porter, files, control } = createPorter();

  let cancel = () => {};

  const types = record(porter.diagnostics.events.subscribe, (event) => {
    if (event.type === "attempt-started") {
      cancel();
    }
  });

  const transfer = files.file("note.txt").write(note(), { mode: "create" });
  const states = statuses(transfer);

  cancel = () => transfer.cancel();
  states.watch(transfer.state.subscribe);
  await flush();

  expect(states.seen).toEqual(["cancelled"]);
  expect(types).toEqual([
    "transfer-queued",
    "attempt-started",
    "transfer-cancelled",
  ]);
  expect(control.calls()).toEqual([]);
});

test("a listener that cancels on stage-entered ends the transfer before the stage is published, with no event after the end", async () => {
  const { porter, files, control } = createPorter();

  let cancel = () => {};

  control.script({ outcome: "hold" });

  const types = record(porter.diagnostics.events.subscribe, (event) => {
    if (event.type === "stage-entered") {
      cancel();
    }
  });

  const transfer = files.file("note.txt").write(note(), { mode: "create" });

  cancel = () => transfer.cancel();
  await flush();
  control.held()[0]?.release();
  await flush();

  expect(transfer.state.get().status).toBe("cancelled");
  expect(types.at(-1)).toBe("transfer-cancelled");
});

test("a listener that cancels on attempt-failed stops the retry: no timer, no retrying state, no retry event", async () => {
  const { porter, files, control, clock } = createPorter();

  let cancel = () => {};

  control.script({ outcome: "fail", code: "NETWORK" });

  const types = record(porter.diagnostics.events.subscribe, (event) => {
    if (event.type === "attempt-failed") {
      cancel();
    }
  });

  const transfer = files.file("note.txt").write(note(), { mode: "create" });
  const states = statuses(transfer);

  cancel = () => transfer.cancel();
  states.watch(transfer.state.subscribe);
  await flush();

  expect(states.seen).toEqual(["running", "cancelled"]);
  expect(types).toEqual([
    "transfer-queued",
    "attempt-started",
    "attempt-failed",
    "transfer-cancelled",
  ]);
  expect(clock.pending()).toBe(0);
});

test("a listener that cancels on retry-scheduled stops the retry before it is published, and leaves no timer", async () => {
  const { porter, files, control, clock } = createPorter();

  let cancel = () => {};

  control.script({ outcome: "fail", code: "NETWORK" });

  const types = record(porter.diagnostics.events.subscribe, (event) => {
    if (event.type === "retry-scheduled") {
      cancel();
    }
  });

  const transfer = files.file("note.txt").write(note(), { mode: "create" });
  const states = statuses(transfer);

  cancel = () => transfer.cancel();
  states.watch(transfer.state.subscribe);
  await flush();

  expect(states.seen).toEqual(["running", "cancelled"]);
  expect(types.at(-1)).toBe("transfer-cancelled");
  expect(clock.pending()).toBe(0);
  expect(control.sessions()).toBe(0);
});

test("a transfer that a diagnostics subscriber cancels while its own change is being counted is counted as ended once", async () => {
  const { porter, files, control } = createPorter({ limits: { history: 1 } });

  const early = files.file("early.txt").write(note(), { mode: "create" });

  early.cancel();
  control.script({ outcome: "hold" });

  const late = files.file("late.txt").write(note(), { mode: "create" });

  await flush();
  porter.diagnostics.subscribe(() => {
    if (late.state.get().status === "retrying") {
      late.cancel();
    }
  });
  control.held()[0]?.fail("NETWORK");
  await flush();

  expect(late.state.get().status).toBe("cancelled");
  expect(porter.transfers.get()).toEqual([late]);
});

test("the snapshot shows the end of a transfer that one of its subscribers cancels as it joins", async () => {
  const { porter, files } = createPorter();

  porter.diagnostics.subscribe(() => {
    const [joined] = porter.diagnostics.get().transfers;

    // The snapshot is read before the cancel, so an older one is kept until somebody renews it.
    if (joined?.status === "queued") {
      porter.transfers.get()[0]?.cancel();
    }
  });

  const transfer = files.file("note.txt").write(note(), { mode: "create" });

  expect(transfer.state.get().status).toBe("cancelled");
  expect(porter.diagnostics.get().transfers).toMatchObject([
    { id: transfer.id, status: "cancelled" },
  ]);

  await flush();
});

test("a cancel while the finalizing stage is published stops the confirmation from running", async () => {
  let confirmed = 0;

  const { custom } = createSessionPorter(async () => ({
    metadata: METADATA,
    confirm: async () => {
      confirmed += 1;

      return METADATA;
    },
  }));

  const transfer = custom.file("note.txt").write(note(), { mode: "create" });

  transfer.state.subscribe(() => {
    const state = transfer.state.get();

    if (state.status === "running" && state.stage === "finalizing") {
      transfer.cancel();
    }
  });

  expect(await transfer.result).toMatchObject({
    status: "cancelled",
    effect: "committed",
  });
  expect(confirmed).toBe(0);
});

test.each<"now" | "monotonic" | "random" | "setTimer">([
  "now",
  "monotonic",
  "random",
  "setTimer",
])(
  "a transfer that the application's clock cancels inside of %s stays cancelled, and leaves no timer",
  async (member) => {
    const inner = createTestClock();
    let isArmed = false;

    let cancel = () => {};

    const act = (called: string) => {
      if (isArmed && called === member) {
        isArmed = false;
        cancel();
      }
    };

    const porter = new Porter({
      storages: {
        custom: {
          name: "custom",
          native: null,
          operations: {
            write: {
              sources: ["bytes"],
              modes: ["upsert"],
              createSession: () => ({
                run: async ({ progress, stage }) => {
                  isArmed = true;
                  progress(4, 13);
                  stage("transferring");

                  throw new PorterError({ code: "NETWORK" });
                },
              }),
            },
          },
        },
      },
      clock: {
        now: () => {
          act("now");

          return inner.now();
        },
        monotonic: () => {
          act("monotonic");

          return inner.monotonic();
        },
        random: () => {
          act("random");

          return inner.random();
        },
        setTimer: (callback, delay) => {
          act("setTimer");

          return inner.setTimer(callback, delay);
        },
      },
    });

    const transfer = porter
      .storage("custom")
      .file("note.txt")
      .write(note(), { mode: "upsert" });

    cancel = transfer.cancel;
    await flush();

    const outcome = await transfer.result;

    expect(isArmed).toBe(false);
    expect(outcome.status).toBe("cancelled");
    expect(transfer.state.get()).toBe(outcome);
    expect(inner.pending()).toBe(0);
  },
);
