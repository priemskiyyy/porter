import type { PorterErrorCode } from "src/types/PorterErrorCode";
import type { PorterErrorOptions } from "src/types/PorterErrorOptions";
import { ERROR_MESSAGES } from "src/utils/constants/errors";

/**
 * An error Porter or an adapter created, with a `code` to branch on. What a
 * provider SDK threw is its `cause`, and never reaches diagnostics. Only
 * `INVALID_CONFIGURATION` and `INVALID_KEY` are ever thrown at you; every
 * other code arrives inside an answer or a transfer state.
 *
 * @example
 * ```ts
 * const outcome = await transfer.result;
 *
 * if (outcome.status === "failed" && outcome.error.code === "UNAUTHORIZED") {
 *   signIn();
 * }
 * ```
 */
export class PorterError extends Error {
  code: PorterErrorCode;
  /** Milliseconds the provider asked to wait before another attempt, or `null`. */
  retryAfter: number | null;

  constructor({
    code,
    message = ERROR_MESSAGES[code],
    cause,
    retryAfter,
  }: PorterErrorOptions) {
    // `{ cause: undefined }` would still give the error a `cause` of its own.
    super(message, cause === undefined ? undefined : { cause });
    this.name = "PorterError";
    this.code = code;
    this.retryAfter = retryAfter ?? null;
  }
}
