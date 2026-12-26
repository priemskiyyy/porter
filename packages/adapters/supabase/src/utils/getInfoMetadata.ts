import type { FileMetadata } from "@priemskiyyy/porter";

import type { SupabaseFileApiLike } from "src/types/SupabaseFileApiLike";

type ObjectInfo = NonNullable<
  Awaited<ReturnType<SupabaseFileApiLike["info"]>>["data"]
>;

const getModified = (lastModified: string | undefined) => {
  const at = Date.parse(lastModified ?? "");

  if (Number.isNaN(at)) {
    return null;
  }

  return { at };
};

// Custom metadata is kept as strings only, as Porter wrote it.
const getCustom = (metadata: ObjectInfo["metadata"]) =>
  Object.fromEntries(
    Object.entries(metadata ?? {}).flatMap(([name, value]) => {
      if (typeof value !== "string") {
        return [];
      }

      return [[name, value]];
    }),
  );

export const getInfoMetadata = ({
  size,
  contentType,
  lastModified,
  metadata,
}: ObjectInfo): FileMetadata => ({
  size: size ?? null,
  contentType: contentType ?? null,
  modified: getModified(lastModified),
  custom: getCustom(metadata),
});
