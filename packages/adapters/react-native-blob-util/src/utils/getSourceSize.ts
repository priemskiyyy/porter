import type { UriSource } from "@priemskiyyy/porter";
import type { BlobUtilLike } from "src/types/BlobUtilLike";
import { getBlobUtilError } from "src/utils/getBlobUtilError";

// The size of the file at a path, else what the source says: the SDK knows no size of a content URI.
export const getSourceSize = async (
  sdk: BlobUtilLike,
  path: string,
  source: UriSource,
) => {
  if (!path.startsWith("/")) {
    return source.size;
  }

  try {
    const { size } = await sdk.fs.stat(path);

    return size;
  } catch (error) {
    throw getBlobUtilError(error, "SOURCE_UNREADABLE");
  }
};
