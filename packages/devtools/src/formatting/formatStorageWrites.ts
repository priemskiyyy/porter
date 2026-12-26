import type { StorageSummary } from "@priemskiyyy/porter";

export const formatStorageWrites = (write: StorageSummary["write"]) => {
  if (write === null) {
    return "no writes";
  }

  return `sources ${write.sources.join(", ")} · modes ${write.modes.join(", ")}`;
};
