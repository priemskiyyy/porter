import type { PorterErrorCode } from "@priemskiyyy/porter";

/** Every failure, in the words a person sees. */
export const ERROR_WORDS: Record<PorterErrorCode, string> = Object.freeze({
  INVALID_CONFIGURATION: "Parcel is misconfigured.",
  INVALID_KEY: "That file name cannot be used.",
  UNSUPPORTED: "This storage cannot do that.",
  SIZE_LIMIT: "The file is larger than 25 MB.",
  CONTENT_TYPE_REJECTED: "Parcel takes images, videos, PDFs and text.",
  SOURCE_UNREADABLE: "The file could not be read.",
  NOT_FOUND: "The file is not there.",
  ALREADY_EXISTS: "A file with that name is already in the inbox.",
  UNAUTHORIZED: "The upload's signature was refused.",
  QUOTA_EXCEEDED: "The studio's bucket is full.",
  RATE_LIMITED: "The bucket asked to slow down.",
  NETWORK: "The connection dropped.",
  UNAVAILABLE: "The bucket is unavailable.",
  TIMEOUT: "The upload took too long.",
  CANCELLED: "The upload was cancelled.",
  PROVIDER: "The bucket failed.",
  QUEUE_FULL: "Too many uploads are waiting.",
  DISPOSED: "Parcel restarted.",
});
