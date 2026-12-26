import type { BlobUtilLike } from "src/types/BlobUtilLike";
import { STAGING_PREFIX } from "src/utils/constants/blobUtil";

// Staged in the cache folder, outside every storage, so no key can name it.
export const getStagingPath = (sdk: BlobUtilLike, random: () => number) =>
  `${sdk.fs.dirs.CacheDir}/${STAGING_PREFIX}${random().toString(36).slice(2)}.bin`;
