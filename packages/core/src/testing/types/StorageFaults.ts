/**
 * How a harness makes its provider fail the next write, for the checks that
 * a failure's effect tells the truth. Leave out what the provider cannot
 * suffer: a local file system has no answer to lose.
 *
 * @example
 * ```ts
 * const faults: StorageFaults = {
 *   refuse: () => fake.answerNext(403),
 *   loseAnswer: () => fake.storeThenDrop(),
 * };
 * ```
 */
export type StorageFaults = {
  /** The provider answers the next write that it kept nothing, as a 403 does. */
  refuse?: (() => void) | undefined;
  /** The provider keeps the next write, and its answer never arrives. */
  loseAnswer?: (() => void) | undefined;
};
