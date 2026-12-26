import type { TusRequestLike } from "src/types/TusRequestLike";
import {
  CREATION_METHOD,
  PATCH_METHOD,
  UPLOAD_LENGTH_HEADER,
  UPLOAD_OFFSET_HEADER,
} from "src/utils/constants/tus";

// The file exists once its upload completes: the creation of an empty one, or the PATCH that reaches the end.
export const canCompleteUpload = (
  request: TusRequestLike,
  chunkSize: number,
  total: number | null,
) => {
  const method = request.getMethod();

  if (method === CREATION_METHOD) {
    return request.getHeader(UPLOAD_LENGTH_HEADER) === "0";
  }

  if (method !== PATCH_METHOD || total === null) {
    return false;
  }

  const offset = Number.parseInt(
    request.getHeader(UPLOAD_OFFSET_HEADER) ?? "",
    10,
  );

  return offset + chunkSize >= total;
};
