import type { TransferState } from "src/types/TransferState";

/** Whether a transfer with this status has ended for good. */
export const ENDED_STATUSES = Object.freeze({
  queued: false,
  running: false,
  retrying: false,
  succeeded: true,
  failed: true,
  cancelled: true,
} satisfies Record<TransferState["status"], boolean>);
