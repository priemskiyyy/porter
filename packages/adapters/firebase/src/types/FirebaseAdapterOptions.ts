import type { FirebaseStorageFunctionsLike } from "src/types/FirebaseStorageFunctionsLike";
import type { FirebaseStorageLike } from "src/types/FirebaseStorageLike";

/**
 * What a Firebase storage is built from: the firebase/storage functions and
 * the instance for the bucket it writes to, both as your app set them up.
 *
 * @example
 * ```ts
 * const options: FirebaseAdapterOptions<typeof sdk, typeof storage> = { sdk, storage: getStorage(app) };
 * ```
 */
export type FirebaseAdapterOptions<
  TSdk extends FirebaseStorageFunctionsLike,
  TStorage extends FirebaseStorageLike,
> = {
  sdk: TSdk;
  /** The instance `getStorage(app)` answered, for the bucket keys live in. */
  storage: TStorage;
};
