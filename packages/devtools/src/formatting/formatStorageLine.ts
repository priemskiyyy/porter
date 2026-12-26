import type { StorageSummary } from "@priemskiyyy/porter";

export const formatStorageLine = ({
  adapter,
  operations,
}: Pick<StorageSummary, "adapter" | "operations">) => {
  if (operations.length === 0) {
    return `${adapter} · no operations`;
  }

  return `${adapter} · ${operations.join(", ")}`;
};
