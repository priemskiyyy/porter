import type { WriteMode, WriteRequest } from "@priemskiyyy/porter";

import { getFileName } from "src/utils/getFileName";

// tusd and most servers read `filename` and `filetype`; `key` says where the
// file belongs.
export const getDefaultMetadata = ({
  key,
  metadata,
}: WriteRequest<"blob" | "bytes" | "uri", WriteMode>): Record<
  string,
  string
> => {
  const filename = getFileName(key);

  if (metadata.contentType === null) {
    return { filename, key };
  }

  return { filename, filetype: metadata.contentType, key };
};
