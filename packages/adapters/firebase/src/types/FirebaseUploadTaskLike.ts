import type { FirebaseMetadataLike } from "src/types/FirebaseMetadataLike";

/**
 * The part of the SDK's `UploadTask` the adapter uses: one `state_changed`
 * observer, the snapshot's metadata and bytes sent, and `cancel`.
 *
 * @example
 * ```ts
 * const task: FirebaseUploadTaskLike = uploadBytesResumable(ref(storage, "cat.jpg"), blob);
 * ```
 */
export type FirebaseUploadTaskLike = {
  snapshot: { metadata: FirebaseMetadataLike; bytesTransferred: number };
  on(
    event: "state_changed",
    next: (snapshot: { bytesTransferred: number; totalBytes: number }) => void,
    error: (error: Error & { code: string }) => void,
    complete: () => void,
  ): () => void;
  cancel(): boolean;
};
