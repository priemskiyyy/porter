import type { Source } from "src/types/Source";
import type { WriteOptions } from "src/types/WriteOptions";
import type { WriteRequest } from "src/types/WriteRequest";

// The options are copied here, once: changing the object afterwards cannot
// change a write that was already asked for.
export const getWriteRequest = (
  key: string,
  source: Source,
  { mode, metadata }: WriteOptions,
): WriteRequest =>
  Object.freeze({
    key,
    mode,
    source,
    metadata: Object.freeze({
      contentType: metadata?.contentType ?? source.hints.contentType,
      custom: Object.freeze({ ...metadata?.custom }),
    }),
  });
