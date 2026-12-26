import { PorterError } from "@priemskiyyy/porter";
import type { HttpResponse, PorterClock } from "@priemskiyyy/porter";

import {
  BODY_ERRORS,
  CODED_STATUS,
  STATUS_ERRORS,
} from "src/utils/constants/s3";
import { getRetryAfter } from "src/utils/getRetryAfter";

const getBodyCode = ({ status, body }: HttpResponse) => {
  if (status !== CODED_STATUS) {
    return undefined;
  }

  const name = /<Code>([A-Za-z]+)<\/Code>/.exec(body)?.[1];

  if (name === undefined) {
    return undefined;
  }

  return BODY_ERRORS[name];
};

// The status says what went wrong, and for a 400 the code in S3's body; the
// body itself stays out of the error, which reaches logs.
export const getResponseError = (
  response: HttpResponse,
  clock: PorterClock,
) => {
  const code =
    getBodyCode(response) ??
    STATUS_ERRORS[response.status] ??
    (response.status >= 500 ? "UNAVAILABLE" : "PROVIDER");

  return new PorterError({
    code,
    message: `S3 answered HTTP ${response.status}.`,
    retryAfter: getRetryAfter(response, clock),
  });
};
