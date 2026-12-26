import type {
  ObservableValue,
  Transfer,
  TransferState,
} from "@priemskiyyy/porter";
import type { Accessor } from "solid-js";

import { useObservableValue } from "src/primitives/internal/useObservableValue";

const NO_TRANSFER: ObservableValue<null> = Object.freeze({
  get: () => null,
  subscribe: () => () => {},
});

/**
 * Observes the state of the transfer an accessor answers, following it when
 * it changes; `null` for no transfer. Observing starts, holds and cancels
 * nothing, and a server render reads `null`.
 *
 * @example
 * ```tsx
 * const state = useTransfer(() => props.transfer);
 *
 * return <span>{state()?.status ?? "idle"}</span>;
 * ```
 */
export const useTransfer = (
  transfer: Accessor<Transfer | null>,
): Accessor<TransferState | null> =>
  useObservableValue<TransferState | null>(() => {
    const current = transfer();

    if (current === null) {
      return NO_TRANSFER;
    }

    return current.state;
  }, null);
