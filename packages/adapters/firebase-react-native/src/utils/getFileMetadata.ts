import type { FileMetadata } from "@priemskiyyy/porter";

import type { FirebaseMetadataLike } from "src/types/FirebaseMetadataLike";

export const getFileMetadata = ({
  size,
  contentType,
  updated,
  customMetadata,
}: FirebaseMetadataLike): FileMetadata => {
  const modified = Date.parse(updated);

  return {
    size: size ?? 0,
    contentType: contentType ?? null,
    modified: Number.isNaN(modified) ? null : { at: modified },
    custom: { ...customMetadata },
  };
};
