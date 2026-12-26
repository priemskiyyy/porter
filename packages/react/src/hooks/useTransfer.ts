import type {
  ObservableValue,
  Transfer,
  TransferState,
} from "@priemskiyyy/porter";

import { useObservable } from "src/hooks/internal/useObservable";

const NO_TRANSFER: ObservableValue<null> = Object.freeze({
  get: () => null,
  subscribe: () => () => {},
});

/**
 * Observes one transfer's state, re-rendering on every change, or answers
 * `null` for no transfer. Observing starts, holds and cancels nothing: the
 * transfer runs whether or not a component watches it.
 *
 * @example
 * ```tsx
 * const state = useTransfer(transfer);
 *
 * if (state?.status === "running") {
 *   return <Progress value={state.progress.transferred} max={state.progress.total} />;
 * }
 * ```
 */
export const useTransfer = (
  transfer: Transfer | null,
): TransferState | null => {
  const state: ObservableValue<TransferState | null> =
    transfer === null ? NO_TRANSFER : transfer.state;

  return useObservable(state, state.get);
};
