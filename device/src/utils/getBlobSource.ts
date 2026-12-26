import { source } from "@priemskiyyy/porter";
import type { Source } from "@priemskiyyy/porter";

/**
 * A React Native Blob of these bytes. React Native builds a Blob from strings
 * and Blobs only, so the bytes must be ASCII, which is the same text either
 * way.
 */
export const getBlobSource = (
  bytes: Uint8Array,
  hints: { name: string; contentType: string },
): Source<"blob"> => {
  if (bytes.some((byte) => byte > 0x7f)) {
    throw new Error("A React Native Blob here is built from ASCII bytes only.");
  }

  return source.blob(
    new Blob([String.fromCharCode(...bytes)], { type: hints.contentType }),
    hints,
  );
};
