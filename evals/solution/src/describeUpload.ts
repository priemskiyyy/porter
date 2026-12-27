import type { DestinationEffect, TransferState } from "@priemskiyyy/porter";
import { messages } from "src/messages";

const ENDINGS: Record<DestinationEffect, string> = {
  none: messages.notSaved,
  unknown: messages.unclear,
  committed: messages.notInAlbum,
};

export const describeUpload = (state: TransferState) => {
  if (state.status === "queued") {
    return messages.waiting;
  }

  if (state.status === "running") {
    if (state.stage === "finalizing") {
      return messages.finishing;
    }

    return messages.uploading;
  }

  if (state.status === "retrying") {
    return messages.again;
  }

  if (state.status === "succeeded") {
    return messages.saved;
  }

  // Stopped or failed: what the vault may have decides, and not who ended it.
  return ENDINGS[state.effect];
};
