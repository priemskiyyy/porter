import type { BlobSource } from "src/types/BlobSource";
import type { BytesSource } from "src/types/BytesSource";
import type { SourceKind } from "src/types/SourceKind";
import type { UriSource } from "src/types/UriSource";

// An indexed map rather than Extract: a conditional type would make the kind
// invariant, and an adapter for fewer kinds would no longer fit Storages.
type SourceByKind = {
  bytes: BytesSource;
  blob: BlobSource;
  uri: UriSource;
};

/**
 * The bytes a write sends, narrowed to the kinds a storage accepts:
 * `Source<"blob" | "bytes">` has no `uri` member, so a React Native file URI
 * handed to a browser-only storage is a type error.
 *
 * @example
 * ```ts
 * const input: Source<"bytes" | "blob"> = source.bytes(new Uint8Array([1, 2, 3]));
 * ```
 */
export type Source<TKind extends SourceKind = SourceKind> = SourceByKind[TKind];
