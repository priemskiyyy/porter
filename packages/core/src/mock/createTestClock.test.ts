import { expect, test } from "vitest";

import { createTestClock } from "src/mock/createTestClock";

test("advance runs due timers in order, including timers they set, and stops at the target", () => {
  const clock = createTestClock({ now: 1_000 });
  const fired: string[] = [];

  clock.setTimer(() => fired.push(`b@${clock.monotonic()}`), 20);
  clock.setTimer(() => {
    fired.push(`a@${clock.monotonic()}`);
    clock.setTimer(() => fired.push(`c@${clock.monotonic()}`), 5);
  }, 10);
  clock.setTimer(() => fired.push("late"), 100);

  clock.advance(30);

  expect(fired).toEqual(["a@10", "c@15", "b@20"]);
  expect(clock.now()).toBe(1_030);
  expect(clock.pending()).toBe(1);
});

test("a cancelled timer never fires", () => {
  const clock = createTestClock();
  const fired: string[] = [];
  const cancel = clock.setTimer(() => fired.push("fired"), 10);

  cancel();
  clock.advance(10);

  expect(fired).toEqual([]);
  expect(clock.pending()).toBe(0);
});

test("advance refuses a duration that would stop or reverse time", () => {
  const clock = createTestClock({ now: 1_000 });

  for (const milliseconds of [Number.NaN, -1, Number.POSITIVE_INFINITY]) {
    expect(() => clock.advance(milliseconds)).toThrow(
      expect.objectContaining({ code: "INVALID_CONFIGURATION" }),
    );
  }

  expect(clock.now()).toBe(1_000);
});
