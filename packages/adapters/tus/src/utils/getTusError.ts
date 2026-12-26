import { PorterError } from "@priemskiyyy/porter";
import type { PorterErrorCode } from "@priemskiyyy/porter";

import type { TusErrorLike } from "src/types/TusErrorLike";
import {
  CONFLICT_STATUS,
  CREATION_METHOD,
  STATUS_ERRORS,
} from "src/utils/constants/tus";

// A 409 to the creation refuses an existing file; to a PATCH it says the
// offset was stale, and the next attempt asks the server for the true one.
const getCode = (status: number, method: string): PorterErrorCode => {
  if (status === CONFLICT_STATUS && method !== CREATION_METHOD) {
    return "UNAVAILABLE";
  }

  return STATUS_ERRORS[status] ?? (status >= 500 ? "UNAVAILABLE" : "PROVIDER");
};

// The SDK's message quotes the upload URL and the server's body, so it stays
// in the cause, out of logs that read the message.
export const getTusError = (error: TusErrorLike) => {
  const method = error.originalRequest?.getMethod() ?? null;
  const status = error.originalResponse?.getStatus() ?? null;

  // No request went out: the SDK could not open the file.
  if (method === null) {
    return new PorterError({ code: "SOURCE_UNREADABLE", cause: error });
  }

  if (status === null) {
    return new PorterError({ code: "NETWORK", cause: error });
  }

  return new PorterError({
    code: getCode(status, method),
    message: `The tus server answered HTTP ${status}.`,
    cause: error,
  });
};
