import type { PorterError } from "src/utils/PorterError";

/**
 * What `bytes()` and `text()` answer. They never reject.
 *
 * @example
 * ```ts
 * const answer = await file.text({ size: { maximum: 65_536 } });
 *
 * if (answer.status === "found") {
 *   render(JSON.parse(answer.value));
 * }
 * ```
 */
export type ReadResult<TValue> =
  | { status: "found"; value: TValue }
  | { status: "missing" }
  | { status: "failed"; error: PorterError };
