import type {
  PorterSnapshot,
  StorageSummary,
  TransferSummary,
} from "@priemskiyyy/porter";

import { useObservable } from "src/hooks/internal/useObservable";
import { usePorter } from "src/hooks/usePorter";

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

const getServerDiagnostics = () => NO_DIAGNOSTICS;

/**
 * Observes the provider's diagnostics snapshot, for a status bar or a log
 * view: the storages, the queue and every listed transfer, with no key, URL
 * or byte. A server render reads an empty snapshot.
 *
 * @example
 * ```tsx
 * const { queue } = useDiagnostics();
 *
 * return <p>{`${queue.running} uploading, ${queue.waiting} waiting`}</p>;
 * ```
 */
export const useDiagnostics = (): PorterSnapshot => {
  const porter = usePorter();

  return useObservable(porter.diagnostics, getServerDiagnostics);
};
