import type { PorterErrorCode } from "@priemskiyyy/porter";

/** Seconds a signed URL works when `access.expiresIn` is not set. */
export const DEFAULT_EXPIRES_IN = 3_600;

/** The type a write without one is sent with; supabase-js would label it text/plain. */
export const DEFAULT_CONTENT_TYPE = "application/octet-stream";

/** Storage API error codes that name an object which already exists. */
export const DUPLICATE_CODE = /duplicate|already ?exists/i;

/** What a refusing status means, where it means one thing. */
export const STATUS_ERRORS: Partial<Record<number, PorterErrorCode>> =
  Object.freeze({
    401: "UNAUTHORIZED",
    403: "UNAUTHORIZED",
    404: "NOT_FOUND",
    409: "ALREADY_EXISTS",
    413: "SIZE_LIMIT",
    415: "CONTENT_TYPE_REJECTED",
    429: "RATE_LIMITED",
  });

/** Escapes of the characters `decodeURI` leaves encoded, which the signing path must send raw. */
export const DECODE_URI_KEPT = /%(?:26|2B|3D|2C|3B|3A|40|24)/g;

/** The Storage API code for a session token it cannot verify or that expired; it answers HTTP 400. */
export const INVALID_JWT_CODE = "InvalidJWT";

/**
 * How the Storage API names a bucket it does not find, which is also its
 * answer to a stat or a download whose login has ended: its code, and its
 * message, because older clients pass on no code.
 */
export const MISSING_BUCKET = /^(?:NoSuchBucket|Bucket not found)$/;

/** How the Storage API names a key with a character it does not take, in the same two ways. */
export const REFUSED_KEY = /^(?:InvalidKey$|Invalid key)/;
