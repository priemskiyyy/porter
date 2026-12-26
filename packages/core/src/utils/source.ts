import type { BlobSource } from "src/types/BlobSource";
import type { BytesSource } from "src/types/BytesSource";
import type { UriSource } from "src/types/UriSource";

type HintOptions = {
  name?: string | undefined;
  contentType?: string | undefined;
};

// A hint that is no whole count of bytes says nothing, so the size stays unknown.
const getSizeHint = (size: number | undefined) => {
  if (size === undefined || !Number.isSafeInteger(size) || size < 0) {
    return null;
  }

  return size;
};

// A File carries its name; a plain Blob does not.
const getBlobName = (blob: Blob) => {
  if ("name" in blob && typeof blob.name === "string") {
    return blob.name;
  }

  return null;
};

/**
 * Builds the sources a write sends. Each is a frozen description that reads
 * nothing: an adapter reads the bytes when the transfer runs.
 *
 * @example
 * ```ts
 * const note = source.bytes(new TextEncoder().encode("Hello"), { name: "hello.txt", contentType: "text/plain" });
 * const picked = source.blob(file);
 * const photo = source.uri(asset.uri, { name: asset.name, contentType: asset.mimeType, size: asset.size });
 * ```
 */
export const source = Object.freeze({
  /** Copies the view once, so changing it afterwards changes nothing. */
  bytes: (view: Uint8Array, hints: HintOptions = {}): BytesSource =>
    Object.freeze({
      kind: "bytes",
      bytes: new Uint8Array(view),
      size: view.byteLength,
      hints: Object.freeze({
        name: hints.name ?? null,
        contentType: hints.contentType ?? null,
      }),
    }),
  /** Takes its size, and its type and name unless the hints give them, from the Blob or File. */
  blob: (blob: Blob, hints: HintOptions = {}): BlobSource =>
    Object.freeze({
      kind: "blob",
      blob,
      size: blob.size,
      hints: Object.freeze({
        name: hints.name ?? getBlobName(blob),
        contentType: hints.contentType ?? (blob.type === "" ? null : blob.type),
      }),
    }),
  /** A locator only: nothing is opened until an adapter that reads URIs sends it. */
  uri: (
    uri: string,
    hints: HintOptions & { size?: number | undefined } = {},
  ): UriSource =>
    Object.freeze({
      kind: "uri",
      uri,
      size: getSizeHint(hints.size),
      hints: Object.freeze({
        name: hints.name ?? null,
        contentType: hints.contentType ?? null,
      }),
    }),
});
