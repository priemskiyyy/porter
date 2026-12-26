import type { AttemptContext } from "@priemskiyyy/porter";

import type { FirebaseTaskLike } from "src/types/FirebaseTaskLike";
import type { FirebaseTaskSnapshotLike } from "src/types/FirebaseTaskSnapshotLike";
import { CANCEL_RETRIES, CANCEL_RETRY_DELAY } from "src/utils/constants/cancel";

export const runTask = (
  task: FirebaseTaskLike,
  {
    signal,
    clock,
    progress,
  }: Pick<AttemptContext, "signal" | "clock" | "progress">,
) =>
  new Promise<FirebaseTaskSnapshotLike>((resolve, reject) => {
    let stopRetrying = () => {};

    // cancel() answers false, and the SDK drops it, until the native task registers; no event may follow to send it again.
    const cancelUntilRegistered = (retries: number) => {
      if (task.cancel() || retries === 0) {
        return;
      }

      stopRetrying = clock.setTimer(() => {
        cancelUntilRegistered(retries - 1);
      }, CANCEL_RETRY_DELAY);
    };

    const handleAbort = () => {
      cancelUntilRegistered(CANCEL_RETRIES);
    };

    // Subscribing starts the task; its first event arrives on a later turn.
    const unsubscribe = task.on("state_changed", (snapshot) => {
      // The SDK drops a cancel sent before its native task registered, so it is sent again.
      if (signal.aborted) {
        task.cancel();

        return;
      }

      progress(
        snapshot.bytesTransferred,
        snapshot.totalBytes < 0 ? null : snapshot.totalBytes,
      );
    });

    const settle = () => {
      stopRetrying();
      unsubscribe();
      signal.removeEventListener("abort", handleAbort);
    };

    signal.addEventListener("abort", handleAbort);
    task.then(
      (snapshot) => {
        settle();
        resolve(snapshot);
      },
      (error) => {
        settle();
        reject(error);
      },
    );
  });
