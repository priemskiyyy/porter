import type { FirebaseStorageModuleLike } from "src/types/FirebaseStorageModuleLike";

/**
 * What a React Native Firebase storage writes through: the SDK's modular
 * functions, and the bucket instance they act on.
 *
 * @example
 * ```ts
 * import * as FirebaseStorage from "@react-native-firebase/storage";
 *
 * const options: FirebaseReactNativeOptions<FirebaseStorage.FirebaseStorage> = {
 *   sdk: FirebaseStorage,
 *   storage: FirebaseStorage.getStorage(),
 * };
 * ```
 */
export type FirebaseReactNativeOptions<TStorage extends object> = {
  /** The module itself, `import * as FirebaseStorage from "@react-native-firebase/storage"`. */
  sdk: FirebaseStorageModuleLike<NoInfer<TStorage>>;
  /** `getStorage()`, or `getStorage(app, "gs://...")` for another app or bucket. */
  storage: TStorage;
};
