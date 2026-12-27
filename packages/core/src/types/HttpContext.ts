import type { PorterClock } from "src/types/PorterClock";
import type { Source } from "src/types/Source";
import type { SourceKind } from "src/types/SourceKind";

/**
 * What a transport sends: the source, or one byte range of it, as the body.
 *
 * @example
 * ```ts
 * const context: HttpContext<"blob"> = {
 *   source: source.blob(picked),
 *   range: { offset: 0, length: 5_242_880 },
 *   contentType: "image/jpeg",
 *   signal,
 *   clock,
 *   progress: (sent, total) => console.log(sent, total),
 *   response: { maximum: 65_536 },
 * };
 * ```
 */
export type HttpContext<TSource extends SourceKind> = {
  source: Source<TSource>;
  /** A slice of the source, for one part of a multipart upload; `null` sends it whole. */
  range: { offset: number; length: number } | null;
  /** The type the body is sent with, unless a signed header sets its own. */
  contentType: string | null;
  signal: AbortSignal;
  /** The Porter's clock, for the randomness and the time a transport needs. Each method works without it. */
  clock: PorterClock;
  progress: (transferred: number, total: number | null) => void;
  /** The most of the response body to keep, counted in characters of its text as `String.length` counts them, not in bytes. */
  response: { maximum: number };
};
