import type { FirebaseTaskSnapshotLike } from "src/types/FirebaseTaskSnapshotLike";

/**
 * The part of the SDK's upload `Task` the adapter uses. A task starts on its
 * first `on` or `then`, and its events arrive on a later turn.
 *
 * @example
 * ```ts
 * const stop = task.on("state_changed", ({ bytesTransferred }) => console.debug(bytesTransferred));
 * ```
 */
export type FirebaseTaskLike = {
  on(
    event: "state_changed",
    next: (snapshot: FirebaseTaskSnapshotLike) => void,
  ): () => void;
  // Without a rejection handler here, the task's own promise rejects unhandled.
  then(
    onFulfilled: (snapshot: FirebaseTaskSnapshotLike) => void,
    onRejected: (error: Error) => void,
  ): void;
  /** False while the native task is not registered yet, when the SDK drops the cancel. */
  cancel(): boolean;
};
