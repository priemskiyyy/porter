import type {
  StorageAdapter,
  StorageOperations,
  WriteOperation,
} from "@priemskiyyy/porter";

import type { BlobUtilLike } from "src/types/BlobUtilLike";

/**
 * A storage over the app's own files: every operation, from file URIs or
 * bytes. It replaces files only: Android's `mv` deletes an existing file
 * before it moves, so `create` is not offered.
 *
 * @example
 * ```ts
 * const drafts: BlobUtilFileSystemStorage<typeof ReactNativeBlobUtil> = blobUtilFileSystem({ sdk: ReactNativeBlobUtil });
 * ```
 */
export type BlobUtilFileSystemStorage<TSdk extends BlobUtilLike> =
  StorageAdapter<
    TSdk,
    {
      write: WriteOperation<"uri" | "bytes", "upsert">;
      stat: NonNullable<StorageOperations["stat"]>;
      read: NonNullable<StorageOperations["read"]>;
      remove: NonNullable<StorageOperations["remove"]>;
      access: NonNullable<StorageOperations["access"]>;
    }
  >;
