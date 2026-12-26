import type {
  PorterSnapshot,
  StorageSummary,
  TransferSummary,
} from "@priemskiyyy/porter";
import type { Accessor } from "solid-js";

import { useObservableValue } from "src/primitives/internal/useObservableValue";
import { usePorter } from "src/primitives/usePorter";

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
 * ```tsx
 * const diagnostics = useDiagnostics();
 *
 * return <span>{diagnostics().queue.waiting} waiting</span>;
 * ```
 */
export const useDiagnostics = (): Accessor<PorterSnapshot> => {
  const porter = usePorter();

  return useObservableValue(() => porter().diagnostics, NO_DIAGNOSTICS);
};
