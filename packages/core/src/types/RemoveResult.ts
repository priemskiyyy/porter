import type { PorterError } from "src/utils/PorterError";

/**
 * What `remove()` answers. It never rejects. After a failure the file may or
 * may not remain; `stat()` says which.
 *
 * @example
 * ```ts
 * const answer = await file.remove();
 * ```
 */
export type RemoveResult =
  | { status: "removed" }
  | { status: "missing" }
  | { status: "failed"; error: PorterError };
