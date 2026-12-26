import type {
  ObservableValue,
  Transfer,
  TransferState,
} from "@priemskiyyy/porter";

import type { ReadableValue } from "../types/ReadableValue.js";
import { useObservableValue } from "./internal/useObservableValue.svelte.js";

const NO_TRANSFER: ObservableValue<null> = Object.freeze({
  get: () => null,
  subscribe: () => () => {},
});

/**
 * Observes the state of the transfer a getter answers, following it when it
 * changes; `null` for no transfer. Observing starts, holds and cancels
 * nothing, and a server render reads `null`.
 *
 * @example
 * ```ts
 * const state = useTransfer(() => transfer);
 * ```
 */
export const useTransfer = (
  transfer: () => Transfer | null,
): ReadableValue<TransferState | null> =>
  useObservableValue<TransferState | null>(() => {
    const current = transfer();

    if (current === null) {
      return NO_TRANSFER;
    }

    return current.state;
  }, null);
