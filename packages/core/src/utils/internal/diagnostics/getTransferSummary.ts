import type { Transfer } from "src/types/Transfer";
import type { TransferState } from "src/types/TransferState";
import type { TransferSummary } from "src/types/TransferSummary";

const getErrorCode = (state: TransferState) => {
  if (state.status === "failed" || state.status === "retrying") {
    return Object.freeze({ code: state.error.code });
  }

  return null;
};

// Everything diagnostics may show about a transfer: never its key.
export const getTransferSummary = ({
  id,
  storage,
  state,
}: Transfer): TransferSummary => {
  const current = state.get();

  return Object.freeze({
    id,
    storage,
    status: current.status,
    attempt: current.attempt,
    progress: current.progress,
    effect: current.effect,
    timestamps: current.timestamps,
    error: getErrorCode(current),
  });
};
