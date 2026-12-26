import type { PorterClock } from "src/types/PorterClock";

/**
 * What Porter hands every adapter call: the signal to honor and the clock to
 * read.
 *
 * @example
 * ```ts
 * const stat = async (key: string, { signal }: OperationContext) =>
 *   api.files.head(key, { signal });
 * ```
 */
export type OperationContext = {
  signal: AbortSignal;
  clock: PorterClock;
};
