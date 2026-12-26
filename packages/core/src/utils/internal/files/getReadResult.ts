import type { ReadResult } from "src/types/ReadResult";
import { MISSING_RESULT } from "src/utils/constants/results";
import { PorterError } from "src/utils/PorterError";

// An adapter checks the size before it reads, so a file that grew in between
// arrives here longer than the maximum it was given.
export const getReadResult = (
  bytes: Uint8Array | null,
  maximum: number,
): ReadResult<Uint8Array> => {
  if (bytes === null) {
    return MISSING_RESULT;
  }

  if (bytes.length > maximum) {
    return Object.freeze({
      status: "failed",
      error: new PorterError({ code: "SIZE_LIMIT" }),
    });
  }

  return Object.freeze({ status: "found", value: bytes });
};
