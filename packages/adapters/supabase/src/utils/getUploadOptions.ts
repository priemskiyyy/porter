import type { Source } from "@priemskiyyy/porter";

import { getMetadataHeader } from "src/utils/getMetadataHeader";

// A Blob's metadata travels as a UTF-8 form field; bytes get the header built here, which storage-js lets override its own.
export const getUploadOptions = ({
  source,
  contentType,
  upsert,
  custom,
}: {
  source: Source<"blob" | "bytes">;
  contentType: string;
  upsert: boolean;
  custom: Record<string, string>;
}) => {
  if (source.kind === "bytes") {
    return {
      contentType,
      upsert,
      headers: { "x-metadata": getMetadataHeader(custom) },
    };
  }

  return { contentType, upsert, metadata: custom };
};
