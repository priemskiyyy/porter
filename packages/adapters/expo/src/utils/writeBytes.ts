import { PorterError } from "@priemskiyyy/porter";
import type { ExpoFileLike } from "src/types/ExpoFileSystemLike";
import { getExpoError } from "src/utils/getExpoError";

// Bytes are in memory, so only the store can fail to take them. On Android the
// SDK drops the count of its one write, so a disk that is nearly full keeps the
// beginning and throws nothing.
export const writeBytes = async (file: ExpoFileLike, bytes: Uint8Array) => {
  try {
    await file.write(bytes);

    if (file.size !== bytes.length) {
      throw new PorterError({
        code: "PROVIDER",
        message: `The device kept ${file.size} of ${bytes.length} bytes.`,
      });
    }
  } catch (error) {
    throw getExpoError(error, "PROVIDER");
  }
};
