import type { TusErrorLike } from "src/types/TusErrorLike";
import {
  CONFLICT_STATUS,
  CREATION_METHOD,
  LOCKED_STATUS,
} from "src/utils/constants/tus";

// A 4xx refused the request before it changed the upload. A lock, a server error, a lost answer or a 409 to a PATCH may hide a completed one: a browser resends a request whose answer was lost, and the server refuses the copy.
export const isRefusal = ({
  originalRequest,
  originalResponse,
}: TusErrorLike) => {
  const status = originalResponse?.getStatus() ?? null;

  if (status === null || status === LOCKED_STATUS) {
    return false;
  }

  if (
    status === CONFLICT_STATUS &&
    originalRequest?.getMethod() !== CREATION_METHOD
  ) {
    return false;
  }

  return status >= 400 && status < 500;
};
