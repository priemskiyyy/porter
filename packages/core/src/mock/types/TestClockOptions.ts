/**
 * Where a test clock starts, and the number it answers for jitter.
 *
 * @example
 * ```ts
 * const clock = createTestClock({ now: 1_760_000_000_000, random: () => 0 });
 * ```
 */
export type TestClockOptions = {
  /** Epoch milliseconds at the start, 0 by default. */
  now?: number | undefined;
  /** 0.5 by default, so retries wait half their step. */
  random?: (() => number) | undefined;
};
