import { PorterError } from "@priemskiyyy/porter";

import { NAMED_ERRORS, STATUS_ERRORS } from "src/utils/constants/amplify";
import { getAmplifyStatus } from "src/utils/getAmplifyStatus";

// An inherited name such as "constructor" is no name the SDK gives an error.
const getNamedCode = (cause: Error | undefined) => {
  if (cause === undefined || !Object.hasOwn(NAMED_ERRORS, cause.name)) {
    return undefined;
  }

  return NAMED_ERRORS[cause.name];
};

// A StorageError's message is S3's or the SDK's own text and can name the
// path, so only its name and status are read; the error stays the cause.
export const getAmplifyError = <TThrown>(thrown: TThrown) => {
  if (thrown instanceof PorterError) {
    return thrown;
  }

  const cause = thrown instanceof Error ? thrown : undefined;
  const named = getNamedCode(cause);
  const status = getAmplifyStatus(thrown);

  if (named !== undefined) {
    return new PorterError({ code: named, cause });
  }

  if (status === null) {
    return new PorterError({ code: "PROVIDER", cause });
  }

  return new PorterError({
    code: STATUS_ERRORS[status] ?? (status >= 500 ? "UNAVAILABLE" : "PROVIDER"),
    message: `S3 answered HTTP ${status}.`,
    cause,
  });
};
