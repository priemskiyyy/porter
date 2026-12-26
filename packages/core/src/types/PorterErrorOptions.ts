import type { PorterErrorCode } from "src/types/PorterErrorCode";

/**
 * What a `PorterError` is built from. A message defaults to a sentence about
 * its code. `cause` keeps the provider's own error for your logs, and never
 * reaches diagnostics.
 *
 * @example
 * ```ts
 * throw new PorterError({ code: "RATE_LIMITED", retryAfter: 2_000, cause: response.error });
 * ```
 */
export type PorterErrorOptions = {
  code: PorterErrorCode;
  message?: string | undefined;
  cause?: Error | undefined;
  /** Milliseconds the provider asked to wait before another attempt. */
  retryAfter?: number | undefined;
};
