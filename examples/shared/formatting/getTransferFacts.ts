import type { TransferState } from "@priemskiyyy/porter";

import type { FactAnswer } from "example-shared/types/FactAnswer";
import { isTransferEnded } from "example-shared/utils/isTransferEnded";

/**
 * The three facts of an upload, answered separately: were the bytes sent,
 * did the bucket keep them, did Parcel confirm them. A fact not true yet is
 * pending while the transfer runs and no once it ended, and an unknown
 * effect is a maybe, never a no.
 */
export const getTransferFacts = (
  state: TransferState,
): Record<"sent" | "stored" | "confirmed", FactAnswer> => {
  const { transferred, total } = state.progress;
  const unsettled: FactAnswer = isTransferEnded(state) ? "no" : "pending";

  const getAnswer = (isTrue: boolean) => {
    if (isTrue) {
      return "yes";
    }

    return unsettled;
  };

  const getStoredAnswer = () => {
    if (state.effect === "unknown") {
      return "maybe";
    }

    return getAnswer(state.effect === "committed");
  };

  return {
    sent: getAnswer(total !== null && transferred >= total),
    stored: getStoredAnswer(),
    confirmed: getAnswer(
      state.status === "succeeded" && state.result.completion === "application",
    ),
  };
};
