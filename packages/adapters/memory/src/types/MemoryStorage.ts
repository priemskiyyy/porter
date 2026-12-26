import type {
  StorageAdapter,
  StorageOperations,
  WriteOperation,
} from "@priemskiyyy/porter";

/**
 * A memory storage: every operation, over bytes and Blobs, enforcing both
 * write modes.
 *
 * @example
 * ```ts
 * const drafts: MemoryStorage = memory();
 * ```
 */
export type MemoryStorage = StorageAdapter<
  null,
  {
    write: WriteOperation<"bytes" | "blob", "create" | "upsert">;
    stat: NonNullable<StorageOperations["stat"]>;
    read: NonNullable<StorageOperations["read"]>;
    remove: NonNullable<StorageOperations["remove"]>;
    access: NonNullable<StorageOperations["access"]>;
  }
>;
