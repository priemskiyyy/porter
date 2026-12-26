/**
 * Request headers a browser refuses to let script set, per the Fetch
 * standard. XHR drops them without a word, so a plan that needs one is
 * refused before any byte leaves.
 */
export const FORBIDDEN_HEADERS = Object.freeze([
  "accept-charset",
  "accept-encoding",
  "access-control-request-headers",
  "access-control-request-method",
  "connection",
  "content-length",
  "cookie",
  "cookie2",
  "date",
  "dnt",
  "expect",
  "host",
  "keep-alive",
  "origin",
  "referer",
  "set-cookie",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "via",
]);

/** Headers a browser refuses only when their value names one of the methods below. */
export const METHOD_OVERRIDE_HEADERS = Object.freeze([
  "x-http-method",
  "x-http-method-override",
  "x-method-override",
]);

/** The methods Fetch forbids as an override, in any letter case. */
export const FORBIDDEN_OVERRIDE_METHODS = Object.freeze([
  "connect",
  "trace",
  "track",
]);

/** The type React Native needs on a raw body that names none. */
export const DEFAULT_CONTENT_TYPE = "application/octet-stream";

/** Header name prefixes a browser refuses the same way. */
export const FORBIDDEN_HEADER_PREFIXES = Object.freeze(["proxy-", "sec-"]);
