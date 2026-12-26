import type {
  StorageAdapter,
  StorageOperations,
  WriteOperation,
} from "@priemskiyyy/porter";

import type { AmplifyStorageLike } from "src/types/AmplifyStorageLike";

/**
 * An Amplify Storage bucket: writes from Blobs or bytes in both modes, since
 * S3 itself refuses an existing object in `create` mode, plus stat, read and
 * access. It offers no remove: Amplify's `remove` deletes every object under
 * `<key>/` instead of the object when there is one.
 *
 * @example
 * ```ts
 * const photos: AmplifyStorage<typeof sdk> = amplify({ sdk });
 * ```
 */
export type AmplifyStorage<TSdk extends AmplifyStorageLike> = StorageAdapter<
  TSdk,
  {
    write: WriteOperation<"blob" | "bytes", "create" | "upsert">;
    stat: NonNullable<StorageOperations["stat"]>;
    read: NonNullable<StorageOperations["read"]>;
    access: NonNullable<StorageOperations["access"]>;
  }
>;
