import type {
  StorageAdapter,
  StorageOperations,
  WriteOperation,
} from "@priemskiyyy/porter";

/**
 * A storage over one Firebase Storage bucket: writes from file URIs or bytes,
 * stat, remove and download URLs. It replaces files only, since the client
 * SDK always overwrites, and it cannot read a file into memory.
 *
 * @example
 * ```ts
 * const photos: FirebaseReactNativeStorage<FirebaseStorage> = firebaseReactNative({ sdk, storage });
 * ```
 */
export type FirebaseReactNativeStorage<TStorage extends object> =
  StorageAdapter<
    TStorage,
    {
      write: WriteOperation<"uri" | "bytes", "upsert">;
      stat: NonNullable<StorageOperations["stat"]>;
      remove: NonNullable<StorageOperations["remove"]>;
      access: NonNullable<StorageOperations["access"]>;
    }
  >;
