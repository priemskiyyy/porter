import type { FirebaseMetadataLike } from "src/types/FirebaseMetadataLike";
import type { FirebaseTaskLike } from "src/types/FirebaseTaskLike";

type ReferenceLike = { fullPath: string };

type UploadMetadataLike = {
  contentType?: string | undefined;
  customMetadata?: Record<string, string> | undefined;
};

/**
 * The modular functions of `@react-native-firebase/storage` 26 the adapter
 * calls. Porter never imports the SDK; pass the module your app already has.
 *
 * @example
 * ```ts
 * import * as FirebaseStorage from "@react-native-firebase/storage";
 *
 * const sdk: FirebaseStorageModuleLike<FirebaseStorage.FirebaseStorage> = FirebaseStorage;
 * ```
 */
export type FirebaseStorageModuleLike<TStorage extends object> = {
  // Method syntax, so the SDK's own reference type fits where this one is named.
  ref(storage: TStorage, path: string): ReferenceLike;
  putFile(
    reference: ReferenceLike,
    filePath: string,
    metadata: UploadMetadataLike,
  ): FirebaseTaskLike;
  uploadBytesResumable(
    reference: ReferenceLike,
    data: Uint8Array,
    metadata: UploadMetadataLike,
  ): FirebaseTaskLike;
  getMetadata(reference: ReferenceLike): Promise<FirebaseMetadataLike>;
  getDownloadURL(reference: ReferenceLike): Promise<string>;
  deleteObject(reference: ReferenceLike): Promise<void>;
};
