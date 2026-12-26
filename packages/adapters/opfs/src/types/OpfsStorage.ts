import type {
  StorageAdapter,
  StorageOperations,
  WriteOperation,
} from "@priemskiyyy/porter";

import type { StorageManagerLike } from "src/types/StorageManagerLike";

/**
 * A storage over the origin private file system: every operation, from bytes
 * or Blobs. It replaces files only: the file system cannot refuse an existing
 * file atomically, so `create` is not offered.
 *
 * @example
 * ```ts
 * const drafts: OpfsStorage<StorageManager> = opfs({ sdk: navigator.storage });
 * ```
 */
export type OpfsStorage<TSdk extends StorageManagerLike> = StorageAdapter<
  TSdk,
  {
    write: WriteOperation<"bytes" | "blob", "upsert">;
    stat: NonNullable<StorageOperations["stat"]>;
    read: NonNullable<StorageOperations["read"]>;
    remove: NonNullable<StorageOperations["remove"]>;
    access: NonNullable<StorageOperations["access"]>;
  }
>;
