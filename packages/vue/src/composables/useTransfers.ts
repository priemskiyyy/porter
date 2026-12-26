import type { Transfer } from "@priemskiyyy/porter";
import { useObservableValue } from "src/composables/internal/useObservableValue";
import { usePorter } from "src/composables/usePorter";
import type { ComputedRef } from "vue";

// Interned, so every server render reads one reference, and frozen like
// every list Porter publishes.
const NO_TRANSFERS: Transfer[] = [];

Object.freeze(NO_TRANSFERS);

/**
 * Observes the provider's transfer list: every running transfer and the most
 * recent ended ones, in the order they were written. A server render reads an empty list.
 *
 * @example
 * ```ts
 * const transfers = useTransfers();
 * ```
 */
export const useTransfers = (): ComputedRef<Transfer[]> => {
  const porter = usePorter();

  return useObservableValue(() => porter.value.transfers, NO_TRANSFERS);
};
