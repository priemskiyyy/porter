import type { TransferState } from "@priemskiyyy/porter";

const ENDED: Record<TransferState["status"], boolean> = Object.freeze({
  queued: false,
  running: false,
  retrying: false,
  succeeded: true,
  failed: true,
  cancelled: true,
});

/** Whether the transfer reached its terminal state, after which it never changes. */
export const isTransferEnded = (state: TransferState) => ENDED[state.status];
