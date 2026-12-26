import type { FileMetadata } from "src/types/FileMetadata";
import type { StatResult } from "src/types/StatResult";
import { MISSING_RESULT } from "src/utils/constants/results";
import { copyMetadata } from "src/utils/internal/files/copyMetadata";

export const getStatResult = (metadata: FileMetadata | null): StatResult => {
  if (metadata === null) {
    return MISSING_RESULT;
  }

  return Object.freeze({ status: "found", metadata: copyMetadata(metadata) });
};
