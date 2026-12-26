import type { Source } from "@priemskiyyy/porter";

// supabase-js sends a Blob as a form part typed by the Blob itself and
// ignores `contentType`, so a Blob of another type is retyped without a copy.
export const getUploadBody = (
  source: Source<"blob" | "bytes">,
  contentType: string,
) => {
  if (source.kind === "bytes") {
    return source.bytes;
  }

  if (source.blob.type === contentType) {
    return source.blob;
  }

  return source.blob.slice(0, source.blob.size, contentType);
};
