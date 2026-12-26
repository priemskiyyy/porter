import type { PorterClock } from "src/types/PorterClock";

/**
 * A clock that moves only when a test says so. `advance` runs every timer
 * that falls due, in order, including timers those timers set.
 *
 * @example
 * ```ts
 * const clock = createTestClock();
 * const porter = new Porter({ storages, clock });
 *
 * clock.advance(30_000);
 * ```
 */
export type TestClock = PorterClock & {
  advance: (milliseconds: number) => void;
  /** Timers set and not yet fired or cancelled. */
  pending: () => number;
};
