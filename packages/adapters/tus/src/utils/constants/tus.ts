import type { PorterErrorCode } from "@priemskiyyy/porter";

/** What a refusing status means, where it means one thing. */
export const STATUS_ERRORS: Partial<Record<number, PorterErrorCode>> =
  Object.freeze({
    401: "UNAUTHORIZED",
    403: "UNAUTHORIZED",
    404: "NOT_FOUND",
    408: "UNAVAILABLE",
    409: "ALREADY_EXISTS",
    410: "NOT_FOUND",
    413: "SIZE_LIMIT",
    423: "UNAVAILABLE",
    429: "RATE_LIMITED",
  });

/** The status tus answers to a PATCH whose offset differs from the server's. */
export const CONFLICT_STATUS = 409;

/** The status a tus server answers while another request holds the upload. */
export const LOCKED_STATUS = 423;

/** The method of tus's creation request. */
export const CREATION_METHOD = "POST";

/** The method of tus's chunk requests. */
export const PATCH_METHOD = "PATCH";

/** The header tus's creation request states the file's length in. */
export const UPLOAD_LENGTH_HEADER = "Upload-Length";

/** The header a tus PATCH states its start offset in. */
export const UPLOAD_OFFSET_HEADER = "Upload-Offset";

/** A tus metadata key: printable ASCII, without the space and the comma that delimit the header. */
export const METADATA_KEY = /^[\x21-\x2b\x2d-\x7e]+$/;
