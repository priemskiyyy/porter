import type { OperationOptions } from "src/types/OperationOptions";

/**
 * A read always names the most bytes it accepts. An adapter stops early when
 * it can, and Porter fails an answer longer than that with `SIZE_LIMIT`.
 *
 * @example
 * ```ts
 * const answer = await file.bytes({ size: { maximum: 1_048_576 } });
 * ```
 */
export type ReadOptions = OperationOptions & {
  size: { maximum: number };
};
