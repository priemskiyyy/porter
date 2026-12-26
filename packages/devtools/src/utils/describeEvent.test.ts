import type { PorterDiagnosticEvent } from "@priemskiyyy/porter";
import { expect, test } from "vitest";

import { describeEvent } from "src/utils/describeEvent";

const storage = { name: "photos" };
const transfer = { id: "7", attempt: 2 };

const EVENTS: PorterDiagnosticEvent[] = [
  { type: "transfer-queued", timestamp: 0, storage, transfer },
  { type: "attempt-started", timestamp: 0, storage, transfer },
  {
    type: "stage-entered",
    timestamp: 0,
    storage,
    transfer,
    stage: "transferring",
  },
  {
    type: "attempt-failed",
    timestamp: 0,
    storage,
    transfer,
    error: { code: "NETWORK" },
    effect: "none",
  },
  { type: "retry-scheduled", timestamp: 0, storage, transfer, delay: 250 },
  {
    type: "transfer-succeeded",
    timestamp: 0,
    storage,
    transfer,
    completion: "application",
  },
  {
    type: "transfer-failed",
    timestamp: 0,
    storage,
    transfer,
    error: { code: "ALREADY_EXISTS" },
    effect: "none",
  },
  {
    type: "transfer-cancelled",
    timestamp: 0,
    storage,
    transfer,
    effect: "unknown",
  },
  { type: "cleanup-failed", timestamp: 0, storage, transfer },
  {
    type: "operation-failed",
    timestamp: 0,
    storage,
    operation: "stat",
    error: { code: "UNAUTHORIZED" },
  },
  { type: "porter-disposed", timestamp: 0 },
];

test("each event is summarised by what it carries", () => {
  expect(
    EVENTS.map((event) => [event.type, describeEvent(event).summary]),
  ).toEqual([
    ["transfer-queued", ""],
    ["attempt-started", "attempt 2"],
    ["stage-entered", "attempt 2 · transferring"],
    ["attempt-failed", "attempt 2 · NETWORK · effect none"],
    ["retry-scheduled", "attempt 2 · retry in 250 ms"],
    ["transfer-succeeded", "completion application"],
    ["transfer-failed", "ALREADY_EXISTS · effect none"],
    ["transfer-cancelled", "effect unknown"],
    ["cleanup-failed", ""],
    ["operation-failed", "stat · UNAUTHORIZED"],
    ["porter-disposed", ""],
  ]);
});

test("every failure is an error, and everything else is filed under what it is about", () => {
  expect(
    EVENTS.map((event) => [event.type, describeEvent(event).kind]),
  ).toEqual([
    ["transfer-queued", "TRANSFER"],
    ["attempt-started", "ATTEMPT"],
    ["stage-entered", "ATTEMPT"],
    ["attempt-failed", "ERROR"],
    ["retry-scheduled", "ATTEMPT"],
    ["transfer-succeeded", "TRANSFER"],
    ["transfer-failed", "ERROR"],
    ["transfer-cancelled", "TRANSFER"],
    ["cleanup-failed", "ERROR"],
    ["operation-failed", "ERROR"],
    ["porter-disposed", "PORTER"],
  ]);
});

test("the storage and the transfer are read where the event has them, and the details are the whole event", () => {
  const [queued] = EVENTS;
  const operation = EVENTS[9];
  const disposed = EVENTS[10];

  if (
    queued === undefined ||
    operation === undefined ||
    disposed === undefined
  ) {
    throw new Error("Expected every event");
  }

  expect(describeEvent(queued)).toEqual({
    kind: "TRANSFER",
    type: "transfer-queued",
    timestamp: 0,
    storage: "photos",
    transfer: "7",
    summary: "",
    details: JSON.stringify(queued, null, 2),
  });
  expect(describeEvent(operation)).toMatchObject({
    storage: "photos",
    transfer: null,
  });
  expect(describeEvent(disposed)).toMatchObject({
    storage: null,
    transfer: null,
  });
});

test("an event type this build does not know still becomes a row filed under the Porter, carrying the whole event", () => {
  // @ts-expect-error a type added by a newer Porter than this build
  const row = describeEvent({ type: "future-event", timestamp: 7 });

  expect(row).toEqual({
    kind: "PORTER",
    type: "future-event",
    timestamp: 7,
    storage: null,
    transfer: null,
    summary: "",
    details: JSON.stringify({ type: "future-event", timestamp: 7 }, null, 2),
  });
});
