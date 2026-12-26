import { PorterError } from "@priemskiyyy/porter";
import type { AttemptContext } from "@priemskiyyy/porter";

import type { FirebaseMetadataLike } from "src/types/FirebaseMetadataLike";
import type { FirebaseUploadTaskLike } from "src/types/FirebaseUploadTaskLike";
import { REFUSED_ERRORS } from "src/utils/constants/firebase";
import { getFirebaseError } from "src/utils/getFirebaseError";

// Settles once with the stored object's metadata or a PorterError, and leaves
// no observer or abort listener behind on any path.
export const waitForUpload = (
  task: FirebaseUploadTaskLike,
  { signal, progress, effect }: AttemptContext,
) =>
  new Promise<FirebaseMetadataLike>((resolve, reject) => {
    const handleAbort = () => {
      finish();
      task.cancel();
      reject(new PorterError({ code: "CANCELLED" }));
    };

    // The SDK calls every observer on a later microtask, never inside `on`.
    const unsubscribe = task.on(
      "state_changed",
      ({ bytesTransferred, totalBytes }) => {
        progress(bytesTransferred, totalBytes);
      },
      (error) => {
        finish();

        // Once bytes went, a refused follow-up request may follow a stored final chunk.
        if (
          task.snapshot.bytesTransferred === 0 &&
          REFUSED_ERRORS.includes(error.code)
        ) {
          effect("none");
        }

        reject(getFirebaseError(error));
      },
      () => {
        finish();
        resolve(task.snapshot.metadata);
      },
    );

    const finish = () => {
      unsubscribe();
      signal.removeEventListener("abort", handleAbort);
    };

    signal.addEventListener("abort", handleAbort, { once: true });
    effect("unknown");
  });
