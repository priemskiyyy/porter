import type {
  StorageAdapter,
  StorageOperations,
  WriteOperation,
} from "@priemskiyyy/porter";

import type { FirebaseStorageFunctionsLike } from "src/types/FirebaseStorageFunctionsLike";
import type { FirebaseStorageLike } from "src/types/FirebaseStorageLike";

/**
 * A storage over one Firebase Storage bucket: every operation, from Blobs or
 * bytes. It replaces files only: the client SDK always overwrites, and
 * Security Rules that refuse an overwrite are invisible to the adapter, so
 * `create` is not offered.
 *
 * @example
 * ```ts
 * const photos: FirebaseAdapterStorage<typeof sdk, typeof storage> = firebase({ sdk, storage });
 * ```
 */
export type FirebaseAdapterStorage<
  TSdk extends FirebaseStorageFunctionsLike,
  TStorage extends FirebaseStorageLike,
> = StorageAdapter<
  { sdk: TSdk; storage: TStorage },
  {
    write: WriteOperation<"blob" | "bytes", "upsert">;
    stat: NonNullable<StorageOperations["stat"]>;
    read: NonNullable<StorageOperations["read"]>;
    remove: NonNullable<StorageOperations["remove"]>;
    access: NonNullable<StorageOperations["access"]>;
  }
>;
