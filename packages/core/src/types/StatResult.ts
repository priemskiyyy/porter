import type { FileMetadata } from "src/types/FileMetadata";
import type { PorterError } from "src/utils/PorterError";

/**
 * What `stat()` answers. It never rejects; an absent file is an answer, not
 * an error.
 *
 * @example
 * ```ts
 * const answer = await file.stat();
 *
 * if (answer.status === "found") {
 *   console.log(answer.metadata.size);
 * }
 * ```
 */
export type StatResult =
  | { status: "found"; metadata: FileMetadata }
  | { status: "missing" }
  | { status: "failed"; error: PorterError };
