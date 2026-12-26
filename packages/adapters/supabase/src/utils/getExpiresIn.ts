import { PorterError } from "@priemskiyyy/porter";

import { DEFAULT_EXPIRES_IN } from "src/utils/constants/supabase";

// Supabase signs for whole seconds, at least one.
export const getExpiresIn = (expiresIn: number | undefined) => {
  if (expiresIn === undefined) {
    return DEFAULT_EXPIRES_IN;
  }

  if (!Number.isInteger(expiresIn) || expiresIn < 1) {
    throw new PorterError({
      code: "INVALID_CONFIGURATION",
      message:
        "access.expiresIn must be a whole number of seconds, at least 1.",
    });
  }

  return expiresIn;
};
