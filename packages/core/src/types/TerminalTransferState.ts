import type { PorterError } from "src/utils/PorterError";
import type { TransferBase } from "src/types/TransferBase";
import type { WriteResult } from "src/types/WriteResult";

/**
 * How a transfer ended. It ends exactly once, and `transfer.result` resolves
 * with this same frozen snapshot. A success is always `committed`; a failure
 * or a cancellation keeps the effect it had reached.
 *
 * @example
 * ```ts
 * const outcome = await transfer.result;
 *
 * if (outcome.status === "failed" && outcome.error.code === "ALREADY_EXISTS") {
 *   askToReplace();
 * }
 * ```
 */
export type TerminalTransferState = TransferBase &
  (
    | { status: "succeeded"; effect: "committed"; result: WriteResult }
    | { status: "failed"; error: PorterError }
    | { status: "cancelled" }
  );
