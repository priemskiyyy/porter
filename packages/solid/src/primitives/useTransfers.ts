import type { Transfer } from "@priemskiyyy/porter";
import type { Accessor } from "solid-js";

import { useObservableValue } from "src/primitives/internal/useObservableValue";
import { usePorter } from "src/primitives/usePorter";

// Interned, so every server render reads one reference, and frozen like
// every list Porter publishes.
const NO_TRANSFERS: Transfer[] = [];

Object.freeze(NO_TRANSFERS);

/**
 * Observes the provider's transfer list: every running transfer, then the
 * most recent ended ones. A server render reads an empty list.
 *
 * @example
 * ```tsx
 * const transfers = useTransfers();
 *
 * return <For each={transfers()}>{(transfer) => <UploadRow transfer={transfer} />}</For>;
 * ```
 */
export const useTransfers = (): Accessor<Transfer[]> => {
  const porter = usePorter();

  return useObservableValue(() => porter().transfers, NO_TRANSFERS);
};
