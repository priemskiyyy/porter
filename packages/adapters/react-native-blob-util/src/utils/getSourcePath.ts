import { PorterError } from "@priemskiyyy/porter";

import type { BlobUtilLike } from "src/types/BlobUtilLike";
import { FILE_SCHEME } from "src/utils/constants/blobUtil";

// A file URI is percent-encoded and the SDK takes the path itself.
const getPath = (uri: string) => {
  if (!uri.startsWith(FILE_SCHEME)) {
    return uri;
  }

  try {
    return decodeURIComponent(uri.slice(FILE_SCHEME.length));
  } catch (error) {
    throw new PorterError({
      code: "SOURCE_UNREADABLE",
      cause: error instanceof Error ? error : undefined,
    });
  }
};

// The SDK sends an empty body for a path that holds no file, so a path is
// checked first; any other URI, such as content://, it resolves itself.
export const getSourcePath = async (sdk: BlobUtilLike, uri: string) => {
  const path = getPath(uri);

  if (!path.startsWith("/")) {
    return path;
  }

  if ((await sdk.fs.exists(path)) && !(await sdk.fs.isDir(path))) {
    return path;
  }

  throw new PorterError({ code: "SOURCE_UNREADABLE" });
};
