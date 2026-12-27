import type { PorterErrorCode } from "@priemskiyyy/porter";

/** Statuses that mean the provider kept the file, unless a plan names its own. */
export const DEFAULT_ACCEPTED = Object.freeze([200, 201, 204]);

/** Characters of a response body kept when `response.maximum` is not set. */
export const DEFAULT_RESPONSE_MAXIMUM = 65_536;

/** What a refusing status means, where it means one thing. */
export const STATUS_ERRORS: Partial<Record<number, PorterErrorCode>> =
  Object.freeze({
    401: "UNAUTHORIZED",
    403: "UNAUTHORIZED",
    404: "NOT_FOUND",
    408: "UNAVAILABLE",
    409: "ALREADY_EXISTS",
    412: "ALREADY_EXISTS",
    413: "SIZE_LIMIT",
    415: "CONTENT_TYPE_REJECTED",
    429: "RATE_LIMITED",
    507: "QUOTA_EXCEEDED",
  });

/** The one server error that says the server stored nothing: it had no room. */
export const INSUFFICIENT_STORAGE = 507;
