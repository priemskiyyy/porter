import type { PorterErrorCode } from "@priemskiyyy/porter";

/** The folder at the root of the origin private file system a storage owns when `directory` is not set. */
export const DEFAULT_DIRECTORY = "porter";

/** The DOMException names that say a key holds no file: nothing at its path, or an entry of the other kind in it. */
export const MISSING_ERRORS = Object.freeze([
  "NotFoundError",
  "TypeMismatchError",
]);

/** The DOMException names of a lookup or a read that lost a race with a write to its key: the key was absent for a moment, or the File became unreadable (File System Standard 2.3.1). */
export const RACE_ERRORS = Object.freeze([
  "NotFoundError",
  "NotReadableError",
  "AbortError",
]);

/** What each DOMException name of the File System Standard means to Porter; any other name is PROVIDER. */
export const OPFS_ERRORS: Partial<Record<string, PorterErrorCode>> =
  Object.freeze({
    /** A write passed the origin's quota, and the writable kept none of it (section 2.5). */
    QuotaExceededError: "QUOTA_EXCEEDED",
    /** A folder or file of the key disappeared while the operation ran. */
    NotFoundError: "NOT_FOUND",
    /** A file stands where one of the key's folders belongs (sections 2.4.2 and 2.4.3). */
    TypeMismatchError: "ALREADY_EXISTS",
    /** The document gets no storage: an opaque origin, or storage the user disabled (section 3). A retry cannot help. */
    SecurityError: "UNSUPPORTED",
    /** An access check refused (section 2.1); the origin private file system always grants one, so only a browser withholding storage answers this. */
    NotAllowedError: "UNSUPPORTED",
    /** A lock the app's own sync access handle holds on the file (section 2.5); it ends when that handle closes. */
    NoModificationAllowedError: "UNAVAILABLE",
  });
