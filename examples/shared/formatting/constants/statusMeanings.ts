import type { TransferState } from "@priemskiyyy/porter";

/** What every transfer status says about the file, for a legend. */
export const STATUS_MEANINGS: Record<TransferState["status"], string> =
  Object.freeze({
    queued: "Waiting for a free slot. Nothing has left the page.",
    running: "Being signed, sent or confirmed, one stage at a time.",
    retrying:
      "An attempt failed with evidence that another is safe, and the next one is scheduled.",
    succeeded:
      "The storage kept the file, and Parcel confirmed it when its server was asked to.",
    failed:
      "It ended with an error. Its effect says whether the file may be in the bucket.",
    cancelled:
      "Stopped on request. Bytes already sent are not taken back, and the effect says so.",
  });
