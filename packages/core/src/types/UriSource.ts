import type { SourceHints } from "src/types/SourceHints";

/**
 * A file the platform reads by its URI, such as a `file://` URI from a React
 * Native picker. Porter never opens it: only an adapter that accepts `uri`
 * sources reads it, natively, without loading it into JavaScript memory.
 *
 * @example
 * ```ts
 * const photo: UriSource = source.uri(asset.uri, { name: asset.name, size: asset.size });
 * ```
 */
export type UriSource = {
  kind: "uri";
  uri: string;
  /** Bytes, when the picker reported them; `null` otherwise. */
  size: number | null;
  hints: SourceHints;
};
