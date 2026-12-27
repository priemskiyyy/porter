import type { PorterErrorCode } from "@priemskiyyy/porter";

/** Bytes uploadData sends as one PutObject; larger data goes up as a multipart upload. */
export const SINGLE_UPLOAD_MAXIMUM = 5_242_880;

/** Seconds a URL from getUrl works when `access.expiresIn` is not set, Amplify's own default. */
export const DEFAULT_EXPIRES_IN = 900;

/** Seconds getUrl signs for at most: seven days. */
export const MAXIMUM_EXPIRES_IN = 604_800;

/** The status S3 answers any range of an empty object with. */
export const EMPTY_RANGE_STATUS = 416;

/** The status of a refused `If-None-Match: *`. */
export const PRECONDITION_FAILED_STATUS = 412;

/** What an HTTP header name is: a token. S3 sends custom metadata as `x-amz-meta-<name>` headers. */
export const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

/** What a custom metadata value may hold: printable US-ASCII, as S3 documents for user metadata. */
export const METADATA_VALUE = /^[\x20-\x7e]*$/;

/** Names of errors the SDK raises before it sends a request, for an input or a setup it validates. */
export const LOCAL_ERRORS = Object.freeze([
  "NoAmplifyContextError",
  "InvalidAmplifyContextError",
  "NoBucket",
  "NoRegion",
  "InvalidStorageBucket",
  "InvalidStoragePathInput",
  "InvalidUploadSource",
  "ObjectIsTooLarge",
  "DnsIncompatibleBucketName",
  "InvalidCustomEndpoint",
  "ForcePathStyleEndpointNotSupported",
]);

/** What an error's name means to Porter, where it means one thing whatever the status. */
export const NAMED_ERRORS: Partial<Record<string, PorterErrorCode>> =
  Object.freeze({
    /** The request got no response. */
    ERR_NETWORK: "NETWORK",
    /** The browser aborted the request, as when the page unloads. */
    ERR_ABORTED: "NETWORK",
    /** The fetch handler of Node and server rendering, where a request got no response. */
    NetworkError: "NETWORK",
    /** No credentials for the signed-in user or the guest. */
    NoCredentials: "UNAUTHORIZED",
    /** A path of the identity, without an identity. */
    NoIdentityId: "UNAUTHORIZED",
    /** S3 asked to slow down, answered as 503. */
    SlowDown: "RATE_LIMITED",
    /** S3 closed a connection that sent nothing for too long, answered as 400. */
    RequestTimeout: "NETWORK",
    /** The credentials expired, answered as 400. */
    ExpiredToken: "UNAUTHORIZED",
    /** The credentials were not valid, answered as 400. */
    InvalidToken: "UNAUTHORIZED",
    /** S3 does not implement a header the request carried, answered as 501. */
    NotImplemented: "UNSUPPORTED",
    /** The object is larger than S3 allows, answered as 400. */
    EntityTooLarge: "SIZE_LIMIT",
    /** The metadata headers are larger than S3 allows, answered as 400. */
    MetadataTooLarge: "SIZE_LIMIT",
    /** The SDK refused an object over 5 TB before sending it. */
    ObjectIsTooLarge: "SIZE_LIMIT",
  });

/** What a refusing status means, where it means one thing. 412 is a refused `If-None-Match: *`; 409 is a conflicting concurrent write, which S3 says to retry. */
export const STATUS_ERRORS: Partial<Record<number, PorterErrorCode>> =
  Object.freeze({
    401: "UNAUTHORIZED",
    403: "UNAUTHORIZED",
    404: "NOT_FOUND",
    409: "UNAVAILABLE",
    412: "ALREADY_EXISTS",
    429: "RATE_LIMITED",
  });

/** The names of errors that can come after S3 assembled a multipart upload: a HEAD's, which the SDK names after its bare status, and S3's for an upload that is not open any more. */
export const COMPLETION_ERROR = /^(?:\d{3}|NotFound|NoSuchUpload)$/;
