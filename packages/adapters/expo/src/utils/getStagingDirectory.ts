import type { ExpoFileSystemLike } from "src/types/ExpoFileSystemLike";
import { STAGING_DIRECTORY } from "src/utils/constants/expo";

// A folder for each form, so two files staged under one name never meet.
export const getStagingDirectory = (
  sdk: ExpoFileSystemLike,
  random: () => number,
) => {
  const directory = new sdk.Directory(
    sdk.Paths.cache.uri,
    STAGING_DIRECTORY,
    random().toString(36).slice(2),
  );

  directory.create({ intermediates: true });

  return directory;
};
