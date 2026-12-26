/**
 * Every time source and timer Porter uses. Durations run on `monotonic` and
 * published timestamps on `now`. Tests pass `createTestClock()` from
 * `@priemskiyyy/porter/mock`.
 *
 * @example
 * ```ts
 * const clock: PorterClock = {
 *   now: () => Date.now(),
 *   monotonic: () => performance.now(),
 *   setTimer: (callback, delay) => {
 *     const timer = setTimeout(callback, delay);
 *
 *     return () => clearTimeout(timer);
 *   },
 *   random: Math.random,
 * };
 * ```
 */
export type PorterClock = {
  /** Epoch milliseconds, for published timestamps. */
  now: () => number;
  /** Milliseconds from an arbitrary origin that never goes back, for durations. */
  monotonic: () => number;
  /** Runs `callback` once after `delay` milliseconds and answers its cancel. */
  setTimer: (callback: () => void, delay: number) => () => void;
  /** A number from 0 up to 1, for retry jitter. */
  random: () => number;
};
