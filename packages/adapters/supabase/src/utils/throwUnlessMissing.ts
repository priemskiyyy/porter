import type { SupabaseErrorLike } from "src/types/SupabaseErrorLike";
import { getSupabaseError } from "src/utils/getSupabaseError";

// A missing object is an answer, `null`; any other error fails the operation.
export const throwUnlessMissing = (error: SupabaseErrorLike) => {
  const failure = getSupabaseError(error);

  if (failure.code !== "NOT_FOUND") {
    throw failure;
  }

  return null;
};
