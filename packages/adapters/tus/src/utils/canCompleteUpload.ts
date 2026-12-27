import { getChunkOffset } from "src/utils/getChunkOffset";
import type { TusRequestLike } from "src/types/TusRequestLike";
import { CREATION_METHOD, UPLOAD_LENGTH_HEADER } from "src/utils/constants/tus";

// The file exists once its upload completes: the creation of an empty one, or the PATCH that reaches the end.
export const canCompleteUpload = (
  request: TusRequestLike,
  chunkSize: number,
  total: number | null,
) => {
  if (request.getMethod() === CREATION_METHOD) {
    return request.getHeader(UPLOAD_LENGTH_HEADER) === "0";
  }

  const offset = getChunkOffset(request);

  return offset !== null && total !== null && offset + chunkSize >= total;
};
