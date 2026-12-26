/**
 * The Firebase Storage instance `getStorage(app)` answered. The adapter only
 * hands it to `ref`; `maxUploadRetryTime` is named because it sets how long
 * the SDK itself retries an upload before it fails.
 *
 * @example
 * ```ts
 * const storage: FirebaseStorageLike = getStorage(app);
 * ```
 */
export type FirebaseStorageLike = {
  maxUploadRetryTime: number;
};
