import type { PorterErrorCode } from "@priemskiyyy/porter";

/** Statuses Cloud Storage answers once the upload is complete, with the object resource as the body. */
export const COMMITTED_STATUSES = Object.freeze([200, 201]);

/** Cloud Storage's "Resume Incomplete": the upload needs more bytes, and nothing exists at the key yet. */
export const INCOMPLETE_STATUS = 308;

/** Statuses a session URI that is no longer valid is answered with: 410 within a week of its start, 404 after. */
export const EXPIRED_STATUSES = Object.freeze([404, 410]);

/** Cloud Storage takes every chunk but the last in multiples of 256 KiB. */
export const CHUNK_ALIGNMENT = 262_144;

/** Bytes per chunk, unless `chunkSize` says otherwise. */
export const DEFAULT_CHUNK_SIZE = 8_388_608;

/** Consecutive 308s that keep under half of their chunk after which the upload stops sending, so a bucket cannot draw out the file a byte at a time. */
export const MAXIMUM_SLOW_ACKNOWLEDGEMENTS = 3;

/** Characters of a response body kept: the object resource Cloud Storage answers with is a few KiB. */
export const RESPONSE_MAXIMUM = 65_536;

/** What a refusing status means, where it means one thing. 412 is a failed `ifGenerationMatch=0`; 408 is one Google documents as retryable. */
export const STATUS_ERRORS: Partial<Record<number, PorterErrorCode>> =
  Object.freeze({
    401: "UNAUTHORIZED",
    403: "UNAUTHORIZED",
    404: "NOT_FOUND",
    408: "UNAVAILABLE",
    410: "NOT_FOUND",
    412: "ALREADY_EXISTS",
    429: "RATE_LIMITED",
  });
