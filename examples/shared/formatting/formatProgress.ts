import type { TransferProgress } from "@priemskiyyy/porter";

import { formatBytes } from "example-shared/formatting/formatBytes";

// "1.2 MB of 3.7 MB", or just what was sent when nothing knows the size.
export const formatProgress = ({ transferred, total }: TransferProgress) => {
  if (total === null) {
    return `${formatBytes(transferred)} sent`;
  }

  return `${formatBytes(transferred)} of ${formatBytes(total)}`;
};
