import { expect, test } from "vitest";

import { formatIsoTimestamp } from "src/formatting/formatIsoTimestamp";

test("a timestamp is shown as an ISO 8601 date in UTC", () => {
  expect(formatIsoTimestamp(1_760_000_000_000)).toBe(
    "2025-10-09T08:53:20.000Z",
  );
});

test.each([Number.NaN, Number.POSITIVE_INFINITY, 9e15, -9e15])(
  "a clock that answered %s has no ISO date",
  (timestamp) => {
    expect(formatIsoTimestamp(timestamp)).toBeNull();
  },
);
