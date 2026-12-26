import type {
  StorageAdapter,
  StorageOperations,
  WriteOperation,
} from "@priemskiyyy/porter";

import type { ExpoFileSystemLike } from "src/types/ExpoFileSystemLike";

/**
 * A storage over the app's own files: every operation, from file URIs or
 * bytes. It replaces files only: a filesystem move cannot refuse an existing
 * file atomically on Android, so `create` is not offered.
 *
 * @example
 * ```ts
 * const drafts: ExpoFileSystemStorage<typeof FileSystem> = expoFileSystem({ sdk: FileSystem });
 * ```
 */
export type ExpoFileSystemStorage<TSdk extends ExpoFileSystemLike> =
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
