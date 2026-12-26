import type { StorageAdapter } from "src/types/StorageAdapter";
import type { StorageOperations } from "src/types/StorageOperations";
import type { WriteOperation } from "src/types/WriteOperation";

/**
 * A storage with every operation, over bytes and Blobs, enforcing both modes.
 *
 * @example
 * ```ts
 * const porter = new Porter({ storages: { uploads: createMockStorage().storage } });
 * ```
 */
export type MockStorage = StorageAdapter<
  null,
  {
    write: WriteOperation<"bytes" | "blob", "create" | "upsert">;
    stat: NonNullable<StorageOperations["stat"]>;
    read: NonNullable<StorageOperations["read"]>;
    remove: NonNullable<StorageOperations["remove"]>;
    access: NonNullable<StorageOperations["access"]>;
  }
>;
