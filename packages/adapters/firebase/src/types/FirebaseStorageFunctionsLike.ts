import type { FirebaseMetadataLike } from "src/types/FirebaseMetadataLike";
import type { FirebaseStorageLike } from "src/types/FirebaseStorageLike";
import type { FirebaseUploadTaskLike } from "src/types/FirebaseUploadTaskLike";

type ReferenceLike = { fullPath: string };

/**
 * The firebase/storage functions the adapter calls. Porter never imports
 * them; pass the ones your app already imports, or the whole module.
 *
 * @example
 * ```ts
 * import * as FirebaseStorage from "firebase/storage";
 *
 * const photos = firebase({ sdk: FirebaseStorage, storage: FirebaseStorage.getStorage(app) });
 * ```
 */
export type FirebaseStorageFunctionsLike = {
  // Method syntax: the SDK's functions take its own reference and storage
  // types, of which these name only a part.
  ref(storage: FirebaseStorageLike, path: string): ReferenceLike;
  uploadBytesResumable(
    ref: ReferenceLike,
    data: Blob | Uint8Array,
    metadata: {
      contentType?: string | undefined;
      customMetadata?: Record<string, string> | undefined;
    },
  ): FirebaseUploadTaskLike;
  getMetadata(ref: ReferenceLike): Promise<FirebaseMetadataLike>;
  getBytes(
    ref: ReferenceLike,
    maxDownloadSizeBytes: number,
  ): Promise<ArrayBuffer>;
  deleteObject(ref: ReferenceLike): Promise<void>;
  getDownloadURL(ref: ReferenceLike): Promise<string>;
};
