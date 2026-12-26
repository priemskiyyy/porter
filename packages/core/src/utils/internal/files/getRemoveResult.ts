import type { RemoveResult } from "src/types/RemoveResult";
import { MISSING_RESULT } from "src/utils/constants/results";

const REMOVED_RESULT: RemoveResult = Object.freeze({ status: "removed" });

export const getRemoveResult = (
  removal: "removed" | "missing",
): RemoveResult => {
  if (removal === "missing") {
    return MISSING_RESULT;
  }

  return REMOVED_RESULT;
};
