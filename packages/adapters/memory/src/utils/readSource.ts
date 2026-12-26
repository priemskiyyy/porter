import { PorterError } from "@priemskiyyy/porter";
import type { Source } from "@priemskiyyy/porter";

import { readBlob } from "src/utils/readBlob";

export const readSource = async (source: Source<"bytes" | "blob">) => {
  if (source.kind === "bytes") {
    return new Uint8Array(source.bytes);
  }

  try {
    return await readBlob(source.blob);
  } catch (error) {
    throw new PorterError({
      code: "SOURCE_UNREADABLE",
      cause: error instanceof Error ? error : undefined,
    });
  }
};
