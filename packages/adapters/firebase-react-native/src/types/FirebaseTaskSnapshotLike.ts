import type { FirebaseMetadataLike } from "src/types/FirebaseMetadataLike";

/**
 * The part of an upload task's snapshot the adapter reads.
 *
 * @example
 * ```ts
 * const handleSnapshot = ({ bytesTransferred, totalBytes }: FirebaseTaskSnapshotLike) => {
 *   console.debug(bytesTransferred, totalBytes);
 * };
 * ```
 */
export type FirebaseTaskSnapshotLike = {
  bytesTransferred: number;
  /** Android answers -1 while the size is unknown. */
  totalBytes: number;
  /** What the server stored, once the upload succeeded. */
  metadata: FirebaseMetadataLike;
};
