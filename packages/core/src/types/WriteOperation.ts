import type { SourceKind } from "src/types/SourceKind";
import type { WriteMode } from "src/types/WriteMode";
import type { WriteRequest } from "src/types/WriteRequest";
import type { WriteSession } from "src/types/WriteSession";

/**
 * An adapter's write: the source kinds it reads, the modes its provider
 * enforces, and a cold factory for one session per transfer.
 *
 * @example
 * ```ts
 * const write: WriteOperation<"blob" | "bytes", "upsert"> = {
 *   sources: ["blob", "bytes"],
 *   modes: ["upsert"],
 *   createSession: (request) => ({ run: (context) => upload(request, context) }),
 * };
 * ```
 */
export type WriteOperation<
  TSource extends SourceKind,
  TMode extends WriteMode,
> = {
  sources: [TSource, ...TSource[]];
  modes: [TMode, ...TMode[]];
  // Method syntax, so an adapter typed for fewer kinds and modes still fits
  // where any adapter is accepted. Creating a session performs no I/O.
  createSession(request: WriteRequest<TSource, TMode>): WriteSession;
};
