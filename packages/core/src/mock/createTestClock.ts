import type { TestClock } from "src/mock/types/TestClock";
import type { TestClockOptions } from "src/mock/types/TestClockOptions";
import { PorterError } from "src/utils/PorterError";

type Timer = { at: number; order: number; callback: () => void };

/**
 * A manual `PorterClock` for tests: time stands still until `advance`.
 *
 * @example
 * ```ts
 * const clock = createTestClock();
 * const porter = new Porter({ storages: { drafts: memory() }, clock });
 * ```
 */
export const createTestClock = ({
  now = 0,
  random = () => 0.5,
}: TestClockOptions = {}): TestClock => {
  const timers = new Set<Timer>();
  let elapsed = 0;
  let order = 0;

  const getNextDue = (until: number) => {
    let next: Timer | null = null;

    for (const timer of timers) {
      if (timer.at > until) {
        continue;
      }

      if (
        next === null ||
        timer.at < next.at ||
        (timer.at === next.at && timer.order < next.order)
      ) {
        next = timer;
      }
    }

    return next;
  };

  return Object.freeze({
    now: () => now + elapsed,
    monotonic: () => elapsed,
    setTimer: (callback: () => void, delay: number) => {
      order += 1;

      const timer = { at: elapsed + Math.max(0, delay), order, callback };

      timers.add(timer);

      return () => {
        timers.delete(timer);
      };
    },
    random,
    advance: (milliseconds: number) => {
      if (!Number.isFinite(milliseconds) || milliseconds < 0) {
        throw new PorterError({
          code: "INVALID_CONFIGURATION",
          message: `advance takes finite milliseconds, not ${milliseconds}.`,
        });
      }

      const until = elapsed + milliseconds;

      for (
        let timer = getNextDue(until);
        timer !== null;
        timer = getNextDue(until)
      ) {
        timers.delete(timer);
        elapsed = timer.at;
        timer.callback();
      }

      // A callback may have advanced the clock itself, and it never goes back.
      elapsed = Math.max(elapsed, until);
    },
    pending: () => timers.size,
  });
};
