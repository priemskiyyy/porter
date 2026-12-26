import type { DestinationEffect } from "src/types/DestinationEffect";
import type { TransferProgress } from "src/types/TransferProgress";

/**
 * What every transfer snapshot carries, whatever its status.
 *
 * @example
 * ```ts
 * const { attempt, effect, progress } = transfer.state.get();
 * ```
 */
export type TransferBase = {
  /** Attempts started so far; 0 while the first waits in the queue. */
  attempt: number;
  progress: TransferProgress;
  effect: DestinationEffect;
  /** Epoch milliseconds of the write call and of the latest change. */
  timestamps: { created: number; updated: number };
};
