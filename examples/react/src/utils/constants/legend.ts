import type { DestinationEffect, TransferState } from "@priemskiyyy/porter";

/** Every transfer status, in the order a transfer can pass through them. */
export const STATUS_ORDER: TransferState["status"][] = [
  "queued",
  "running",
  "retrying",
  "succeeded",
  "failed",
  "cancelled",
];

/** Every effect, from nothing in the bucket to a file it acknowledged. */
export const EFFECT_ORDER: DestinationEffect[] = [
  "none",
  "unknown",
  "committed",
];
