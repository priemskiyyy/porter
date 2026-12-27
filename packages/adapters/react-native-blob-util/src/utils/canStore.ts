import type { BlobUtilLike } from "src/types/BlobUtilLike";

// Whether the device still takes one byte, at a path the caller removes. Both
// platforms reject a write that a full device refuses.
export const canStore = async (sdk: BlobUtilLike, staged: string) => {
  try {
    await sdk.fs.writeFile(staged, [0], "ascii");

    return true;
  } catch {
    return false;
  }
};
