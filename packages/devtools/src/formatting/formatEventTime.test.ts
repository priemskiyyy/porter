import { expect, test } from "vitest";

import { formatEventTime } from "src/formatting/formatEventTime";

test("an event time is shown to the millisecond, in local time", () => {
  const time = new Date(2026, 8, 20, 9, 5, 7, 42).getTime();

  expect(formatEventTime(time)).toBe("09:05:07.042");
});

test.each([Number.NaN, Number.POSITIVE_INFINITY, 9e15, -9e15])(
  "the time of a clock that answered %s is shown as placeholders, never thrown on",
  (timestamp) => {
    expect(formatEventTime(timestamp)).toBe("--:--:--.---");
  },
);
