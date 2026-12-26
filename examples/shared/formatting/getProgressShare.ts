import type { TransferProgress } from "@priemskiyyy/porter";

// A share from 0 to 1, or null when nothing knows the size.
export const getProgressShare = ({ transferred, total }: TransferProgress) => {
  if (total === null || total === 0) {
    return null;
  }

  return Math.min(1, transferred / total);
};
