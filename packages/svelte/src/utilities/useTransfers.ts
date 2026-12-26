import type { Transfer } from "@priemskiyyy/porter";

import type { ReadableValue } from "../types/ReadableValue.js";
import { useObservableValue } from "./internal/useObservableValue.svelte.js";
import { usePorterContext } from "./internal/usePorterContext.js";

// Interned, so every server render reads one reference, and frozen like
// every list Porter publishes.
const NO_TRANSFERS: Transfer[] = [];

Object.freeze(NO_TRANSFERS);

/**
 * Observes the provider's transfer list: every running transfer, then the
 * most recent ended ones. A server render reads an empty list.
 *
 * @example
 * ```ts
 * const transfers = useTransfers();
 * ```
 */
export const useTransfers = (): ReadableValue<Transfer[]> => {
  const porter = usePorterContext();

  return useObservableValue(() => porter.current.transfers, NO_TRANSFERS);
};
