import type {
  ExpoDirectoryLike,
  ExpoFileLike,
} from "src/types/ExpoFileSystemLike";

export const discard = (staged: ExpoFileLike | ExpoDirectoryLike) => {
  try {
    if (staged.exists) {
      staged.delete();
    }
  } catch {
    // A failed cleanup must not replace the failure or the answer it follows.
  }
};
