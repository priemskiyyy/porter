import type { TerminalTransferState } from "src/types/TerminalTransferState";
import type { TransferBase } from "src/types/TransferBase";
import type { TransferStage } from "src/types/TransferStage";
import type { PorterError } from "src/utils/PorterError";

/**
 * One frozen snapshot of a transfer. It keeps its identity until something
 * changes, so a UI can compare snapshots by reference.
 *
 * @example
 * ```ts
 * const state = transfer.state.get();
 *
 * if (state.status === "retrying") {
 *   showRetry(state.error.code, state.next.at);
 * }
 * ```
 */
export type TransferState =
  | (TransferBase &
      (
        | { status: "queued" }
        | { status: "running"; stage: TransferStage }
        | {
            status: "retrying";
            error: PorterError;
            /** Epoch milliseconds of the next attempt. */
            next: { at: number };
          }
      ))
  | TerminalTransferState;
