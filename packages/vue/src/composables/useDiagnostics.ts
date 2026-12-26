import type {
  PorterSnapshot,
  StorageSummary,
  TransferSummary,
} from "@priemskiyyy/porter";
import type { ComputedRef } from "vue";

import { useObservableValue } from "src/composables/internal/useObservableValue";
import { usePorter } from "src/composables/usePorter";

const NO_STORAGES: StorageSummary[] = [];
const NO_TRANSFERS: TransferSummary[] = [];

Object.freeze(NO_STORAGES);
Object.freeze(NO_TRANSFERS);

// Interned, so the server and the hydrating pass read one snapshot that holds no request's transfers.
const NO_DIAGNOSTICS: PorterSnapshot = Object.freeze({
  state: "active",
  storages: NO_STORAGES,
  transfers: NO_TRANSFERS,
  queue: Object.freeze({ running: 0, waiting: 0 }),
});

/**
 * Observes the provider's diagnostics snapshot, for a status bar or a log
 * view, with no key, URL or byte. A server render reads an empty snapshot.
 *
 * @example
 * ```ts
 * const diagnostics = useDiagnostics();
 * const waiting = computed(() => diagnostics.value.queue.waiting);
 * ```
 */
export const useDiagnostics = (): ComputedRef<PorterSnapshot> => {
  const porter = usePorter();

  return useObservableValue(() => porter.value.diagnostics, NO_DIAGNOSTICS);
};
