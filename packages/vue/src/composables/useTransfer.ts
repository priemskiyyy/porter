import type {
  ObservableValue,
  Transfer,
  TransferState,
} from "@priemskiyyy/porter";
import { toValue } from "vue";
import type { ComputedRef, MaybeRefOrGetter } from "vue";

import { useObservableValue } from "src/composables/internal/useObservableValue";

const NO_TRANSFER: ObservableValue<null> = Object.freeze({
  get: () => null,
  subscribe: () => () => {},
});

/**
 * Observes one transfer's state from a ref, a getter or a value, following
 * it when it changes; `null` for no transfer. Observing starts, holds and
 * cancels nothing, and a server render reads `null`.
 *
 * @example
 * ```ts
 * const state = useTransfer(() => props.transfer);
 * const percent = computed(() => {
 *   const total = state.value?.progress.total ?? null;
 *
 *   if (state.value === null || total === null) {
 *     return null;
 *   }
 *
 *   return state.value.progress.transferred / total;
 * });
 * ```
 */
export const useTransfer = (
  transfer: MaybeRefOrGetter<Transfer | null>,
): ComputedRef<TransferState | null> =>
  useObservableValue<TransferState | null>(() => {
    const current = toValue(transfer);

    if (current === null) {
      return NO_TRANSFER;
    }

    return current.state;
  }, null);
