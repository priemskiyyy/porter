import type { BlobUtilLike } from "src/types/BlobUtilLike";

export const discard = async (sdk: BlobUtilLike, path: string) => {
  try {
    if (await sdk.fs.exists(path)) {
      await sdk.fs.unlink(path);
    }
  } catch {
    // A failed cleanup must not replace the failure or the answer it follows.
  }
};
