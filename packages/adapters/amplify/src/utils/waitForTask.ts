import { PorterError } from "@priemskiyyy/porter";

import type { AmplifyTaskLike } from "src/types/AmplifyTaskLike";

// Settles once: with the task's result, or with CANCELLED as soon as the
// signal aborts, since a task stops only on its next request. Leaves no
// abort listener behind.
export const waitForTask = <TResult>(
  task: AmplifyTaskLike<TResult>,
  signal: AbortSignal,
) =>
  new Promise<TResult>((resolve, reject) => {
    const handleAbort = () => {
      task.cancel();
      reject(new PorterError({ code: "CANCELLED" }));
    };

    signal.addEventListener("abort", handleAbort, { once: true });
    task.result
      .finally(() => {
        signal.removeEventListener("abort", handleAbort);
      })
      .then(resolve, reject);
  });
