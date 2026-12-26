import type { WriteMode, WriteRequest } from "@priemskiyyy/porter";

import { getFileName } from "src/utils/getFileName";

// The browser reader of tus-js-client slices a Blob; its React Native branch
// fetches a `{ uri }` file as a Blob, and `name` feeds its fingerprint.
export const getUploadFile = ({
  key,
  source,
  metadata,
}: WriteRequest<"blob" | "bytes" | "uri", WriteMode>) => {
  const type = metadata.contentType ?? "";

  if (source.kind === "blob") {
    return source.blob;
  }

  if (source.kind === "bytes") {
    return new Blob([source.bytes], { type });
  }

  return { uri: source.uri, name: getFileName(key), type };
};
