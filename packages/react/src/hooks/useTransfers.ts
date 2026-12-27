import type { Transfer } from "@priemskiyyy/porter";
import { useObservable } from "src/hooks/internal/useObservable";
import { usePorter } from "src/hooks/usePorter";

// Interned, so the server snapshot is one reference per render, and frozen
// like every list Porter publishes.
const NO_TRANSFERS: Transfer[] = [];

Object.freeze(NO_TRANSFERS);

const getServerTransfers = () => NO_TRANSFERS;

/**
 * Observes the provider's transfer list: every running transfer and the most
 * recent ended ones, in the order they were written. The list changes when a
 * transfer joins or leaves it; read each transfer's own state with `useTransfer`. A server render reads
 * an empty list.
 *
 * @example
 * ```tsx
 * const transfers = useTransfers();
 *
 * return transfers.map((transfer) => <UploadRow key={transfer.id} transfer={transfer} />);
 * ```
 */
export const useTransfers = (): Transfer[] => {
  const porter = usePorter();

  return useObservable(porter.transfers, getServerTransfers);
};
