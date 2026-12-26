import type { TusUploadLike } from "src/types/TusUploadLike";

/**
 * The part of tus-js-client the adapter uses: its `Upload` class. Porter
 * never imports it; pass the module your app already has.
 *
 * @example
 * ```ts
 * import * as tusClient from "tus-js-client";
 *
 * const videos = tus({ sdk: tusClient, endpoint: "https://tus.example/files/", modes: ["upsert"] });
 * ```
 */
export type TusLike = {
  Upload: typeof TusUploadLike;
};
