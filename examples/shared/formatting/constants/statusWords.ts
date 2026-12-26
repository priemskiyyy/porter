import type { TransferStage, TransferState } from "@priemskiyyy/porter";

/** Every transfer status, in words true of any storage. */
export const STATUS_WORDS: Record<TransferState["status"], string> =
  Object.freeze({
    queued: "Waiting",
    running: "In progress",
    retrying: "Retrying soon",
    succeeded: "Done",
    failed: "Failed",
    cancelled: "Cancelled",
  });

/** Every stage of a running write, in words true of any storage. */
export const STAGE_WORDS: Record<TransferStage, string> = Object.freeze({
  preparing: "Preparing",
  transferring: "Sending the bytes",
  finalizing: "Being confirmed",
});
