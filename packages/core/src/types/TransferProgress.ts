/**
 * Bytes sent so far and, when known, how many there are in all. Reaching the
 * total says the bytes left, not that the provider kept them: the transfer's
 * `effect` and terminal state say that. An empty file has a total of 0.
 *
 * @example
 * ```ts
 * const { transferred, total } = transfer.state.get().progress;
 * const share = total === null || total === 0 ? null : transferred / total;
 * ```
 */
export type TransferProgress = {
  transferred: number;
  total: number | null;
};
