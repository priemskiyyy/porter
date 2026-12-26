import type { SourceHints } from "src/types/SourceHints";

/**
 * A Blob or a File, as a browser file input or a drop hands it over. Its size
 * and type come from the Blob unless the hints say otherwise.
 *
 * @example
 * ```ts
 * const picked: BlobSource = source.blob(file);
 * ```
 */
export type BlobSource = {
  kind: "blob";
  blob: Blob;
  size: number;
  hints: SourceHints;
};
