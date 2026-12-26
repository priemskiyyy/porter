import type { FileMetadata } from "@priemskiyyy/porter";

import type { AmplifyStorageLike } from "src/types/AmplifyStorageLike";

type Properties = Awaited<ReturnType<AmplifyStorageLike["getProperties"]>>;

const getModified = (lastModified: Date | undefined) => {
  const at = lastModified?.getTime() ?? Number.NaN;

  if (Number.isNaN(at)) {
    return null;
  }

  return { at };
};

export const getPropertiesMetadata = ({
  size,
  contentType,
  lastModified,
  metadata,
}: Properties): FileMetadata => ({
  size: size ?? null,
  contentType: contentType ?? null,
  modified: getModified(lastModified),
  custom: metadata ?? {},
});
