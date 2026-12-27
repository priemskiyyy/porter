import type { TusRequestLike } from "src/types/TusRequestLike";
import { PATCH_METHOD, UPLOAD_OFFSET_HEADER } from "src/utils/constants/tus";

// Where a chunk starts; `null` for a request that carries none.
export const getChunkOffset = (request: TusRequestLike) => {
  if (request.getMethod() !== PATCH_METHOD) {
    return null;
  }

  const offset = Number.parseInt(
    request.getHeader(UPLOAD_OFFSET_HEADER) ?? "",
    10,
  );

  if (Number.isNaN(offset)) {
    return null;
  }

  return offset;
};
