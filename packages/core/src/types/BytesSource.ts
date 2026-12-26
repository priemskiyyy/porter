import type { SourceHints } from "src/types/SourceHints";

/**
 * Bytes held in memory. `source.bytes()` copies the view once into a plain
 * `ArrayBuffer`, so changing the original afterwards cannot change what is
 * written, and a `Blob` or a request body accepts the bytes as they are.
 *
 * @example
 * ```ts
 * const note: BytesSource = source.bytes(new TextEncoder().encode("Hello"));
 * ```
 */
export type BytesSource = {
  kind: "bytes";
  bytes: Uint8Array<ArrayBuffer>;
  size: number;
  hints: SourceHints;
};
