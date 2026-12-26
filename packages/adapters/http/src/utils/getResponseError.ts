import { PorterError } from "@priemskiyyy/porter";
import type { HttpResponse, PorterClock } from "@priemskiyyy/porter";

import { STATUS_ERRORS } from "src/utils/constants/http";
import { getRetryAfter } from "src/utils/getRetryAfter";

// The status says what went wrong; the body is the provider's own words and
// stays out of the error, which reaches logs.
export const getResponseError = (
  response: HttpResponse,
  clock: PorterClock,
) => {
  const code =
    STATUS_ERRORS[response.status] ??
    (response.status >= 500 ? "UNAVAILABLE" : "PROVIDER");

  return new PorterError({
    code,
    message: `The upload was answered with HTTP ${response.status}.`,
    retryAfter: getRetryAfter(response, clock),
  });
};
