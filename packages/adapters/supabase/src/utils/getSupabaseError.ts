import { PorterError } from "@priemskiyyy/porter";
import type { PorterErrorCode } from "@priemskiyyy/porter";
import type { SupabaseErrorLike } from "src/types/SupabaseErrorLike";
import {
  DUPLICATE_CODE,
  INVALID_JWT_CODE,
  REFUSED_KEY,
  STATUS_ERRORS,
} from "src/utils/constants/supabase";
import { getSupabaseStatus } from "src/utils/getSupabaseStatus";
import { isNamed } from "src/utils/isNamed";

const getCode = (error: SupabaseErrorLike): PorterErrorCode => {
  const named = [error.code, error.statusCode].some(
    (value) => typeof value === "string" && DUPLICATE_CODE.test(value),
  );

  if (named) {
    return "ALREADY_EXISTS";
  }

  if (error.code === INVALID_JWT_CODE) {
    return "UNAUTHORIZED";
  }

  const status = getSupabaseStatus(error);

  // supabase-js wraps what fetch rejected with, a TypeError when no response came.
  if (status === null) {
    if (error.originalError instanceof TypeError) {
      return "NETWORK";
    }

    return "PROVIDER";
  }

  if (status >= 500) {
    return "UNAVAILABLE";
  }

  return STATUS_ERRORS[status] ?? "PROVIDER";
};

// The error's message is the provider's own words; it stays in the cause.
export const getSupabaseError = (error: SupabaseErrorLike) => {
  if (isNamed(error, REFUSED_KEY)) {
    return new PorterError({
      code: "UNSUPPORTED",
      message:
        "Supabase does not take this key: only ASCII letters, digits, spaces and some punctuation.",
      cause: error,
    });
  }

  return new PorterError({ code: getCode(error), cause: error });
};
