import type { TransferProgress } from "@priemskiyyy/porter";

// Exact bytes, because a rounded unit hides the last few that did not arrive.
export const formatByteProgress = ({
  transferred,
  total,
}: TransferProgress) => {
  if (total === null) {
    return `${transferred} B`;
  }

  return `${transferred} of ${total} B`;
};
