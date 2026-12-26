import type { RecordedEvent } from "src/types/internal/RecordedEvent";
import { filterEvents } from "src/utils/filterEvents";
import { expect, test } from "vitest";

const recorded = (
  overrides: Partial<RecordedEvent> & Pick<RecordedEvent, "id" | "type">,
): RecordedEvent => ({
  kind: "TRANSFER",
  timestamp: 0,
  storage: "photos",
  transfer: "1",
  summary: "",
  details: "{}",
  ...overrides,
});

const events = [
  recorded({ id: 1, type: "transfer-queued" }),
  recorded({
    id: 2,
    type: "attempt-failed",
    kind: "ERROR",
    summary: "attempt 1 · NETWORK · effect none",
  }),
  recorded({
    id: 3,
    type: "transfer-queued",
    storage: "backups",
    transfer: "2",
  }),
  recorded({ id: 4, type: "transfer-succeeded", transfer: "3" }),
  recorded({
    id: 5,
    type: "operation-failed",
    storage: "backups",
    transfer: null,
    kind: "ERROR",
    summary: "stat · UNAUTHORIZED",
  }),
  recorded({
    id: 6,
    type: "porter-disposed",
    storage: null,
    transfer: null,
    kind: "PORTER",
  }),
];

const ids = (filtered: RecordedEvent[]) => filtered.map((entry) => entry.id);

test("a selected storage keeps its own events and the ones that belong to none", () => {
  const filtered = filterEvents(events, {
    storage: "photos",
    query: "",
    kind: null,
  });

  // A disposed Porter is often why a storage went quiet.
  expect(ids(filtered)).toEqual([1, 2, 4, 6]);
});

test("the search matches type, storage, transfer, summary and details, ignoring case, and kinds narrow further", () => {
  const search = (query: string, kind: RecordedEvent["kind"] | null = null) =>
    ids(filterEvents(events, { storage: null, query, kind }));

  expect(search("NETWORK")).toEqual([2]);
  expect(search("failed")).toEqual([2, 5]);
  expect(search("backups")).toEqual([3, 5]);
  expect(search("disposed")).toEqual([6]);
  expect(search("unauthorized", "ERROR")).toEqual([5]);
  expect(search("", "ERROR")).toEqual([2, 5]);
  expect(search("  ")).toEqual([1, 2, 3, 4, 5, 6]);
  expect(
    ids(
      filterEvents(
        [
          recorded({
            id: 7,
            type: "cleanup-failed",
            details: '{"attempt": 9}',
          }),
        ],
        {
          storage: null,
          query: 'attempt": 9',
          kind: null,
        },
      ),
    ),
  ).toEqual([7]);
});

test("the search matches the time a row shows", () => {
  const time = new Date(2_026, 0, 2, 13, 4, 5, 678).getTime();

  const filtered = filterEvents(
    [...events, recorded({ id: 7, type: "transfer-queued", timestamp: time })],
    { storage: null, query: "13:04:05.678", kind: null },
  );

  expect(ids(filtered)).toEqual([7]);
});
