import type { PorterErrorCode } from "@priemskiyyy/porter";

/** Statuses S3 stores an object or a part with: 200 for a PUT, 204 or 201 for a POST form. */
export const ACCEPTED_STATUSES = Object.freeze([200, 201, 204]);

/** Characters of a response body kept: S3 answers a success or an error in a few hundred. */
export const RESPONSE_MAXIMUM = 65_536;

/** Bytes from which a source of known size goes up in parts, unless `multipart.threshold` says otherwise. */
export const DEFAULT_MULTIPART_THRESHOLD = 104_857_600;

/** Bytes per part, unless `multipart.partSize` says otherwise. */
export const DEFAULT_PART_SIZE = 8_388_608;

/** S3 refuses a part below 5 MiB unless it is the last one. */
export const MINIMUM_PART_SIZE = 5_242_880;

/** S3 refuses a part above 5 GiB. */
export const MAXIMUM_PART_SIZE = 5_368_709_120;

/** S3 numbers parts from 1 to 10,000. */
export const MAXIMUM_PARTS = 10_000;

/** What a refusing status means, where it means one thing. 412 is a failed `If-None-Match: *`; 409 is a conflicting concurrent operation on the key, which S3 says to retry; 501 is a header S3 does not implement. */
export const STATUS_ERRORS: Partial<Record<number, PorterErrorCode>> =
  Object.freeze({
    401: "UNAUTHORIZED",
    403: "UNAUTHORIZED",
    404: "NOT_FOUND",
    408: "UNAVAILABLE",
    409: "UNAVAILABLE",
    412: "ALREADY_EXISTS",
    413: "SIZE_LIMIT",
    415: "CONTENT_TYPE_REJECTED",
    429: "RATE_LIMITED",
    501: "PROVIDER",
  });

/** The status S3 answers with an error code in the body when the code, not the status, says what went wrong. */
export const CODED_STATUS = 400;

/** S3 answers a timeout, an oversized object and an undersized part with a 400 and these codes; S3 sends no 408, 413 or 415. */
export const BODY_ERRORS: Partial<Record<string, PorterErrorCode>> =
  Object.freeze({
    RequestTimeout: "UNAVAILABLE",
    EntityTooLarge: "SIZE_LIMIT",
    EntityTooSmall: "SIZE_LIMIT",
  });

/** The one server error that says S3 rejected the request unserved: a header it does not implement. */
export const NOT_IMPLEMENTED_STATUS = 501;
