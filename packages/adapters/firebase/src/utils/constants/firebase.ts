import type { PorterErrorCode } from "@priemskiyyy/porter";

/** What each Firebase Storage error code means to Porter; any other code is PROVIDER. */
export const FIREBASE_ERRORS: Partial<Record<string, PorterErrorCode>> =
  Object.freeze({
    /** The server answered 404 for the object. */
    "storage/object-not-found": "NOT_FOUND",
    /** Security Rules refused the request, answered as 403. */
    "storage/unauthorized": "UNAUTHORIZED",
    /** No signed-in user where the rules need one, answered as 401. */
    "storage/unauthenticated": "UNAUTHORIZED",
    /** App Check refused the app, answered as 401. */
    "storage/unauthorized-app": "UNAUTHORIZED",
    /** The object has no download token, so `getDownloadURL` has no URL to give. */
    "storage/no-download-url": "UNSUPPORTED",
    /** The app's token provider could not reach the network; the SDK passes its error on for reads and removals. */
    "auth/network-request-failed": "NETWORK",
    /** The task was cancelled. */
    "storage/canceled": "CANCELLED",
    /** The bucket's quota is spent, answered as 402. */
    "storage/quota-exceeded": "QUOTA_EXCEEDED",
    /** The SDK retried past `maxUploadRetryTime` or `maxOperationRetryTime`. */
    "storage/retry-limit-exceeded": "NETWORK",
    /** The uploaded bytes failed their checksum. */
    "storage/invalid-checksum": "PROVIDER",
    /** The server recorded another size than the SDK sent. */
    "storage/server-file-wrong-size": "PROVIDER",
    /** Any other server answer. */
    "storage/unknown": "PROVIDER",
  });

/** Firebase Storage error codes that mean the server, or the SDK before sending, kept nothing. */
export const REFUSED_ERRORS = Object.freeze([
  "storage/unauthorized",
  "storage/unauthenticated",
  "storage/unauthorized-app",
  "storage/quota-exceeded",
  "storage/invalid-argument",
]);

/** The most bytes the SDK sends in one request; a larger file goes in chunks, after a request that stores nothing. */
export const ONE_REQUEST_SIZE = 262_144;

/** The least milliseconds the SDK waits before it sends a request again: its backoff starts at two seconds in every version the peer range admits so far, 12.0.0 to 12.19.0. */
export const MINIMUM_RESEND_WAIT = 2_000;
