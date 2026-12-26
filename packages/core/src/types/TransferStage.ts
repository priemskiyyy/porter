/**
 * The part of a running write: asking for permission or a plan, sending the
 * bytes, then confirming them. An adapter reports each one as it enters it.
 *
 * @example
 * ```ts
 * const stage: TransferStage = "transferring";
 * ```
 */
export type TransferStage = "preparing" | "transferring" | "finalizing";
