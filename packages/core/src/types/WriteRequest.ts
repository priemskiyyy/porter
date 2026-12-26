import type { Source } from "src/types/Source";
import type { SourceKind } from "src/types/SourceKind";
import type { WriteMode } from "src/types/WriteMode";

/**
 * One validated write, as the adapter receives it. Its source is one of the
 * kinds the adapter declared and its mode one of the modes it enforces, so an
 * adapter never checks either again.
 *
 * @example
 * ```ts
 * const createSession = ({ key, mode, source, metadata }: WriteRequest<"blob">) => ({
 *   run: () => upload({ key, overwrite: mode === "upsert", body: source.blob, type: metadata.contentType }),
 * });
 * ```
 */
export type WriteRequest<
  TSource extends SourceKind = SourceKind,
  TMode extends WriteMode = WriteMode,
> = {
  key: string;
  mode: TMode;
  source: Source<TSource>;
  metadata: {
    /** The write's content type, else the source's own, else `null`. */
    contentType: string | null;
    custom: Record<string, string>;
  };
};
