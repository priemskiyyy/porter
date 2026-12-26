import type { ReadResult } from "src/types/ReadResult";
import { decodeUtf8 } from "src/utils/internal/text/decodeUtf8";

export const getTextResult = (
  result: ReadResult<Uint8Array>,
): ReadResult<string> => {
  if (result.status !== "found") {
    return result;
  }

  return Object.freeze({ status: "found", value: decodeUtf8(result.value) });
};
