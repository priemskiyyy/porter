import type { ExpoFileSystemLike } from "src/types/ExpoFileSystemLike";
import { STAGING_DIRECTORY } from "src/utils/constants/expo";

// Staged in the cache folder, outside every storage, so no key can name it.
export const getStagingFile = (
  sdk: ExpoFileSystemLike,
  random: () => number,
) => {
  const directory = new sdk.Directory(sdk.Paths.cache.uri, STAGING_DIRECTORY);

  directory.create({ intermediates: true, idempotent: true });

  return new sdk.File(directory.uri, `${random().toString(36).slice(2)}.bin`);
};
