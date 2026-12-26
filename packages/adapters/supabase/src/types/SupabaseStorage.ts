import type {
  StorageAdapter,
  StorageOperations,
  WriteOperation,
} from "@priemskiyyy/porter";

import type { SupabaseStorageLike } from "src/types/SupabaseStorageLike";

/**
 * A Supabase Storage bucket: every operation, from Blobs or bytes, with both
 * write modes, since Supabase itself refuses to overwrite in `create` mode.
 *
 * @example
 * ```ts
 * const photos: SupabaseStorage<typeof client.storage> = supabase({ sdk: client.storage, bucket: "photos" });
 * ```
 */
export type SupabaseStorage<TSdk extends SupabaseStorageLike> = StorageAdapter<
  TSdk,
  {
    write: WriteOperation<"blob" | "bytes", "create" | "upsert">;
    stat: NonNullable<StorageOperations["stat"]>;
    read: NonNullable<StorageOperations["read"]>;
    remove: NonNullable<StorageOperations["remove"]>;
    access: NonNullable<StorageOperations["access"]>;
  }
>;
