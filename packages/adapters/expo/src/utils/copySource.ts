import { PorterError } from "@priemskiyyy/porter";
import type { UriSource } from "@priemskiyyy/porter";
import type {
  ExpoFileLike,
  ExpoFileSystemLike,
} from "src/types/ExpoFileSystemLike";
import { getExpoError } from "src/utils/getExpoError";
import { getSourceFile } from "src/utils/getSourceFile";

// Copies the picked file natively. On Android the SDK copies as many bytes as
// the opened file says it has, which is none for the pipe a cloud drive's
// provider answers, and calls that done: a file known to hold something never
// becomes an empty one.
export const copySource = async (
  sdk: ExpoFileSystemLike,
  { uri, size }: UriSource,
  destination: ExpoFileLike,
) => {
  const file = getSourceFile(sdk, uri);

  try {
    await file.copy(destination);

    if (destination.size === 0 && ((size ?? 0) > 0 || file.size > 0)) {
      throw new PorterError({ code: "SOURCE_UNREADABLE" });
    }
  } catch (error) {
    // A file that is there fails to copy for the store's reasons, such as a full disk.
    throw getExpoError(error, file.exists ? "PROVIDER" : "SOURCE_UNREADABLE");
  }
};
