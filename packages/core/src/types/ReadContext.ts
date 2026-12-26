import type { OperationContext } from "src/types/OperationContext";

/**
 * A read's context. The adapter answers at most `size.maximum` bytes, and
 * throws `SIZE_LIMIT` for a larger file rather than truncating it.
 *
 * @example
 * ```ts
 * const read = async (key: string, { size, signal }: ReadContext) =>
 *   api.files.download(key, { maxBytes: size.maximum, signal });
 * ```
 */
export type ReadContext = OperationContext & {
  size: { maximum: number };
};
