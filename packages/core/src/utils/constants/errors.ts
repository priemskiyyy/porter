import type { PorterErrorCode } from "src/types/PorterErrorCode";

/** The message an error gets when whoever created it gave none. */
export const ERROR_MESSAGES = Object.freeze({
  INVALID_CONFIGURATION: "The options cannot work.",
  INVALID_KEY:
    "A key segment is empty, is . or .., or holds a separator, a control character or an unpaired surrogate.",
  UNSUPPORTED: "The storage cannot do this.",
  SIZE_LIMIT: "The file is larger than allowed.",
  CONTENT_TYPE_REJECTED: "The file's content type is not allowed.",
  SOURCE_UNREADABLE: "The source could not be read.",
  NOT_FOUND: "The provider found no such file or container.",
  ALREADY_EXISTS: "A file already exists at this key.",
  UNAUTHORIZED: "The provider refused the credentials or the permission.",
  QUOTA_EXCEEDED: "The storage is full.",
  RATE_LIMITED: "The provider asked to slow down.",
  NETWORK: "No response arrived.",
  UNAVAILABLE: "The provider is unavailable for now.",
  TIMEOUT: "The operation ran past its deadline.",
  CANCELLED: "The operation was cancelled.",
  PROVIDER: "The provider failed.",
  QUEUE_FULL: "Too many writes are waiting.",
  DISPOSED: "The Porter was disposed.",
} satisfies Record<PorterErrorCode, string>);

/** Whether a later attempt can get past a failure with this code. */
export const RETRYABLE_ERRORS = Object.freeze({
  INVALID_CONFIGURATION: false,
  INVALID_KEY: false,
  UNSUPPORTED: false,
  SIZE_LIMIT: false,
  CONTENT_TYPE_REJECTED: false,
  SOURCE_UNREADABLE: false,
  NOT_FOUND: false,
  ALREADY_EXISTS: false,
  UNAUTHORIZED: false,
  QUOTA_EXCEEDED: false,
  RATE_LIMITED: true,
  NETWORK: true,
  UNAVAILABLE: true,
  TIMEOUT: false,
  CANCELLED: false,
  PROVIDER: false,
  QUEUE_FULL: false,
  DISPOSED: false,
} satisfies Record<PorterErrorCode, boolean>);
