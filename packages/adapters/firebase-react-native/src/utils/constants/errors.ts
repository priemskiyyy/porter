import type { PorterErrorCode } from "@priemskiyyy/porter";

/** The Porter code of each error code React Native Firebase Storage 26 rejects with; any other is `PROVIDER`. */
export const FIREBASE_ERROR_CODES: Partial<Record<string, PorterErrorCode>> =
  Object.freeze({
    /** No object exists at the reference. */
    "storage/object-not-found": "NOT_FOUND",
    /** Security Rules refused the request. */
    "storage/unauthorized": "UNAUTHORIZED",
    /** The rules need a signed-in user, and there is none. */
    "storage/unauthenticated": "UNAUTHORIZED",
    /** The task was cancelled. */
    "storage/cancelled": "CANCELLED",
    /** The bucket's quota is used up. */
    "storage/quota-exceeded": "QUOTA_EXCEEDED",
    /** The SDK's own retries ran out of time. */
    "storage/retry-limit-exceeded": "NETWORK",
    /** The local file does not exist on the device. */
    "storage/file-not-found": "SOURCE_UNREADABLE",
    /** iOS may not read the local file at this path. */
    "storage/invalid-device-file-path": "SOURCE_UNREADABLE",
    /** iOS found no photo library asset for this ph:// URI. */
    "storage/asset-library-removed": "SOURCE_UNREADABLE",
    /** iOS could not export the photo library asset to a file. */
    "storage/ios-asset-failure": "SOURCE_UNREADABLE",
  });

const refusals: PorterErrorCode[] = [
  "UNAUTHORIZED",
  "QUOTA_EXCEEDED",
  "SOURCE_UNREADABLE",
];

/** The codes of a write the provider refused before it kept anything. */
export const REFUSAL_CODES = Object.freeze(refusals);
