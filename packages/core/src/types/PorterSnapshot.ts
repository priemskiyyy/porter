import type { StorageSummary } from "src/types/StorageSummary";
import type { TransferSummary } from "src/types/TransferSummary";

/**
 * Everything diagnostics show at one moment, frozen. It is built only when
 * read.
 *
 * @example
 * ```ts
 * const { queue } = porter.diagnostics.get();
 * console.debug(`${queue.running} running, ${queue.waiting} waiting`);
 * ```
 */
export type PorterSnapshot = {
  state: "active" | "disposed";
  storages: StorageSummary[];
  /** In the order of `porter.transfers`. */
  transfers: TransferSummary[];
  queue: { running: number; waiting: number };
};
