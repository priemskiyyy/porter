import { PorterError } from "@priemskiyyy/porter";

import {
  DEFAULT_EXPIRES_IN,
  MAXIMUM_EXPIRES_IN,
} from "src/utils/constants/amplify";

// getUrl signs for whole seconds, from one up to seven days.
export const getExpiresIn = (expiresIn: number | undefined) => {
  if (expiresIn === undefined) {
    return DEFAULT_EXPIRES_IN;
  }

  if (
    !Number.isInteger(expiresIn) ||
    expiresIn < 1 ||
    expiresIn > MAXIMUM_EXPIRES_IN
  ) {
    throw new PorterError({
      code: "INVALID_CONFIGURATION",
      message:
        "access.expiresIn must be a whole number of seconds from 1 to 604,800.",
    });
  }

  return expiresIn;
};
