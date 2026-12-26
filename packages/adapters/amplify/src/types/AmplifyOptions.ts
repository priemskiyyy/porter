import type { AmplifyBucket } from "src/types/AmplifyBucket";
import type { AmplifyPath } from "src/types/AmplifyPath";
import type { AmplifyStorageLike } from "src/types/AmplifyStorageLike";

/**
 * What an Amplify storage is built from: the aws-amplify/storage functions
 * your app configured, the bucket, the path every key goes under, and how
 * long the URLs `access()` signs keep working.
 *
 * @example
 * ```ts
 * const options: AmplifyOptions<typeof sdk> = {
 *   sdk,
 *   prefix: ({ identityId }) => `private/${identityId}/`,
 *   access: { expiresIn: 600 },
 * };
 * ```
 */
export type AmplifyOptions<TSdk extends AmplifyStorageLike> = {
  sdk: TSdk;
  /** Amplify's default bucket when left out. */
  bucket?: AmplifyBucket | undefined;
  /** Put before every key: a path such as `media/`, or a function of the identity, as Amplify's `path` takes one. */
  prefix?: AmplifyPath | undefined;
  access?:
    | {
        /** Whole seconds a URL works, 900 by default and 604,800 (seven days) at most. */
        expiresIn?: number | undefined;
      }
    | undefined;
};
