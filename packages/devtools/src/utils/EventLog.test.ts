import type { PorterDiagnosticEvent } from "@priemskiyyy/porter";
import { expect, test } from "vitest";

import { EventLog } from "src/utils/EventLog";

const queued = (id: string): PorterDiagnosticEvent => ({
  type: "transfer-queued",
  timestamp: 1_000,
  storage: { name: "photos" },
  transfer: { id, attempt: 0 },
});

test("keeps the newest events first within a clamped limit and notifies once per microtask", async () => {
  const log = new EventLog(0);
  let notifications = 0;

  log.subscribe(() => {
    notifications += 1;
  });

  log.add(queued("1"));
  log.add(queued("2"));
  expect(log.get().map((entry) => entry.transfer)).toEqual(["2"]);
  expect(notifications).toBe(0);

  await Promise.resolve();
  expect(notifications).toBe(1);

  log.setLimit(5_000);

  for (let index = 3; index <= 1_002; index += 1) {
    log.add(queued(index.toString()));
  }

  expect(log.get()).toHaveLength(1_000);
  expect(log.get()[0]?.id).toBe(1_002);

  log.setLimit(2.9);
  expect(log.get().map((entry) => entry.id)).toEqual([1_002, 1_001]);
  log.clear();
  expect(log.get()).toEqual([]);
});

test("a limit that is not a number falls back to 200 instead of throwing into the host", () => {
  const log = new EventLog(Number.NaN);

  for (let index = 0; index < 250; index += 1) {
    log.add(queued(index.toString()));
  }

  expect(log.get()).toHaveLength(200);
});

test("records the description alongside the event", () => {
  const log = new EventLog(10);

  log.add({
    type: "attempt-failed",
    timestamp: 1_000,
    storage: { name: "photos" },
    transfer: { id: "7", attempt: 2 },
    error: { code: "NETWORK" },
    effect: "unknown",
  });

  expect(log.get()).toEqual([
    {
      id: 1,
      kind: "ERROR",
      type: "attempt-failed",
      timestamp: 1_000,
      storage: "photos",
      transfer: "7",
      summary: "attempt 2 · NETWORK · effect unknown",
      details: JSON.stringify(
        {
          type: "attempt-failed",
          timestamp: 1_000,
          storage: { name: "photos" },
          transfer: { id: "7", attempt: 2 },
          error: { code: "NETWORK" },
          effect: "unknown",
        },
        null,
        2,
      ),
    },
  ]);
});

test("an observer removed by an earlier one during a notification is not called", async () => {
  const log = new EventLog(10);
  const calls: string[] = [];

  let stopSecond = () => {};

  log.subscribe(() => {
    calls.push("first");
    stopSecond();
  });
  stopSecond = log.subscribe(() => {
    calls.push("second");
  });

  log.add(queued("1"));
  await Promise.resolve();

  expect(calls).toEqual(["first"]);
});
