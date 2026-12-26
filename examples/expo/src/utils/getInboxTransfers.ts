import type { Transfer } from "@priemskiyyy/porter";

// A draft save is a write too, but the inbox's words (shared, in the bucket, confirmed) describe only uploads.
export const getInboxTransfers = (transfers: Transfer[]) =>
  transfers.filter((transfer) => transfer.storage.name === "inbox");
