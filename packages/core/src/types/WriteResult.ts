import type { FileMetadata } from "src/types/FileMetadata";

/**
 * A finished write. `completion` says who confirmed it: the provider's commit
 * alone, or the application's own backend on top of it.
 *
 * @example
 * ```ts
 * const outcome = await transfer.result;
 *
 * if (outcome.status === "succeeded" && outcome.result.completion === "application") {
 *   showShared(outcome.result.key);
 * }
 * ```
 */
export type WriteResult = {
  key: string;
  metadata: FileMetadata;
  completion: "provider" | "application";
};
