import type { FileMetadata } from "src/types/FileMetadata";
import type { OperationContext } from "src/types/OperationContext";

/**
 * What a session's `run` answers once the provider committed the file. With
 * `confirm`, Porter calls it next as the finalizing stage, and a retry after
 * a failed confirmation calls only `confirm`: the file is never sent again.
 *
 * @example
 * ```ts
 * const commit: AdapterCommit = {
 *   metadata,
 *   confirm: ({ signal }) => api.uploads.confirm(receipt, { signal }),
 * };
 * ```
 */
export type AdapterCommit = {
  /** What the provider kept, as far as the adapter knows it. */
  metadata: FileMetadata;
  /** Your backend's confirmation of the committed file; the write succeeds with what it answers. */
  confirm?: ((context: OperationContext) => Promise<FileMetadata>) | undefined;
};
