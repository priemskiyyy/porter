import { PorterError } from "@priemskiyyy/porter";

import type { FileSystemDirectoryHandleLike } from "src/types/FileSystemDirectoryHandleLike";

// Asked before anything is created, so a key that names a folder changes nothing.
export const getExistingFile = async (
  folder: FileSystemDirectoryHandleLike,
  name: string,
) => {
  try {
    return await folder.getFileHandle(name);
  } catch (thrown) {
    if (thrown instanceof Error && thrown.name === "NotFoundError") {
      return null;
    }

    if (thrown instanceof Error && thrown.name === "TypeMismatchError") {
      throw new PorterError({
        code: "ALREADY_EXISTS",
        message: "A folder already exists at this key.",
        cause: thrown,
      });
    }

    throw thrown;
  }
};
