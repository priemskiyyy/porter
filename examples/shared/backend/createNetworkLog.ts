import type { NetworkEntry } from "example-shared/backend/types/NetworkEntry";
import { createValueStore } from "example-shared/utils/createValueStore";

// Newest first, and bounded, so a long session stays readable.
const MAXIMUM_ENTRIES = 40;

type Outcome = Exclude<NetworkEntry["outcome"], "pending">;

export const createNetworkLog = () => {
  const entries = createValueStore<NetworkEntry[]>([]);
  let sequence = 0;

  const settle = (id: number, outcome: Outcome) => {
    entries.set(
      entries.get().map((entry) => {
        if (entry.id !== id) {
          return entry;
        }

        return Object.freeze({ ...entry, outcome, ended: Date.now() });
      }),
    );
  };

  // Records a request as pending and answers how to settle it.
  const open = (
    method: NetworkEntry["method"],
    path: string,
    bytes: number | null,
  ) => {
    sequence += 1;

    const entry: NetworkEntry = Object.freeze({
      id: sequence,
      method,
      path,
      outcome: "pending",
      bytes,
      started: Date.now(),
      ended: null,
    });

    entries.set([entry, ...entries.get()].slice(0, MAXIMUM_ENTRIES));

    return (outcome: Outcome) => settle(entry.id, outcome);
  };

  return { entries, open, clear: () => entries.set([]) };
};
