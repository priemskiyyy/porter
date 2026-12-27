import type { ExpoFileSystemLike } from "src/types/ExpoFileSystemLike";
import { getExpoError } from "src/utils/getExpoError";

// The SDK throws a plain Error for a URI it cannot make a file of, such as an iOS photo library one.
export const getSourceFile = (sdk: ExpoFileSystemLike, uri: string) => {
  try {
    return new sdk.File(uri);
  } catch (error) {
    throw getExpoError(error, "SOURCE_UNREADABLE");
  }
};
