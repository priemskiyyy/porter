/**
 * What went wrong, for an error Porter or an adapter created.
 *
 * - `INVALID_CONFIGURATION`, `INVALID_KEY`: options or a key segment that
 *   cannot work; thrown synchronously.
 * - `UNSUPPORTED`: the provider cannot do what was asked, such as reading a
 *   URI scheme it does not know.
 * - `SIZE_LIMIT`, `CONTENT_TYPE_REJECTED`: the write's validation, or the
 *   provider's own limit, refused the source.
 * - `SOURCE_UNREADABLE`: the source could not be read.
 * - `NOT_FOUND`, `ALREADY_EXISTS`: the provider said the file, or its
 *   container, is missing, or refused to overwrite a file in `create` mode.
 * - `UNAUTHORIZED`, `QUOTA_EXCEEDED`: the provider refused the request.
 * - `RATE_LIMITED`, `NETWORK`, `UNAVAILABLE`: a failure a later attempt can
 *   get past; only these are retried.
 * - `TIMEOUT`, `CANCELLED`: the operation's own deadline or signal ended it.
 * - `PROVIDER`: any other provider failure; its error is the `cause`.
 * - `QUEUE_FULL`, `DISPOSED`: Porter admitted nothing.
 *
 * @example
 * ```ts
 * const code: PorterErrorCode = "ALREADY_EXISTS";
 * ```
 */
export type PorterErrorCode =
  | "INVALID_CONFIGURATION"
  | "INVALID_KEY"
  | "UNSUPPORTED"
  | "SIZE_LIMIT"
  | "CONTENT_TYPE_REJECTED"
  | "SOURCE_UNREADABLE"
  | "NOT_FOUND"
  | "ALREADY_EXISTS"
  | "UNAUTHORIZED"
  | "QUOTA_EXCEEDED"
  | "RATE_LIMITED"
  | "NETWORK"
  | "UNAVAILABLE"
  | "TIMEOUT"
  | "CANCELLED"
  | "PROVIDER"
  | "QUEUE_FULL"
  | "DISPOSED";
