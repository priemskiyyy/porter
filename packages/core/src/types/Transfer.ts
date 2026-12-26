import type { ObservableValue } from "src/types/ObservableValue";
import type { TerminalTransferState } from "src/types/TerminalTransferState";
import type { TransferState } from "src/types/TransferState";

/**
 * One write, from the moment it is asked for until it ends. It returns
 * synchronously, starts on a later turn, and keeps running whether or not
 * anything observes it.
 *
 * @example
 * ```ts
 * const transfer = file.write(source.blob(picked), { mode: "create" });
 * const stop = transfer.state.subscribe(() => render(transfer.state.get()));
 * const outcome = await transfer.result;
 *
 * stop();
 * ```
 */
export type Transfer = {
  /** Unique within its Porter. */
  id: string;
  storage: { name: string };
  key: string;
  state: ObservableValue<TransferState>;
  /** Resolves once, with the terminal state. It never rejects. */
  result: Promise<TerminalTransferState>;
  /**
   * Ends the transfer now, synchronously, and aborts the provider's work.
   * Bytes already sent are not recalled: the effect says what may remain. A
   * no-op once the transfer ended.
   */
  cancel: () => void;
};
