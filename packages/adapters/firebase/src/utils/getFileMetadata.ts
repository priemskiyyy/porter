import type { FileMetadata } from "@priemskiyyy/porter";

import type { FirebaseMetadataLike } from "src/types/FirebaseMetadataLike";

export const getFileMetadata = ({
  size,
  contentType,
  updated,
  customMetadata,
}: FirebaseMetadataLike): FileMetadata => {
  const at = Date.parse(updated);

  return {
    size,
    contentType: contentType ?? null,
    modified: Number.isNaN(at) ? null : { at },
    custom: customMetadata ?? {},
  };
};
