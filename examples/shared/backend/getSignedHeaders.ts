import type { HttpUploadIntent } from "@priemskiyyy/porter-http";

// A create is signed with If-None-Match, so the bucket itself refuses a
// file that is already there: Porter never checks first.
export const getSignedHeaders = ({ mode, contentType }: HttpUploadIntent) => {
  const headers = { "Content-Type": contentType ?? "application/octet-stream" };

  if (mode === "upsert") {
    return headers;
  }

  return { ...headers, "If-None-Match": "*" };
};
