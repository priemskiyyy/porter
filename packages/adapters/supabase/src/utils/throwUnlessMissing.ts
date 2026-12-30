import { PorterError } from "@priemskiyyy/porter";
import type { SupabaseErrorLike } from "src/types/SupabaseErrorLike";
import { MISSING_BUCKET } from "src/utils/constants/supabase";
import { getSupabaseError } from "src/utils/getSupabaseError";
import { isNamed } from "src/utils/isNamed";

// A missing object is an answer, `null`; any other error fails the operation.
export const throwUnlessMissing = (error: SupabaseErrorLike) => {
  if (isNamed(error, MISSING_BUCKET)) {
    throw new PorterError({
      code: "NOT_FOUND",
      message:
        "Supabase finds no such bucket, which is also its answer to a login that has ended.",
      cause: error,
    });
  }

  const failure = getSupabaseError(error);

  if (failure.code !== "NOT_FOUND") {
    throw failure;
  }

  return null;
};
