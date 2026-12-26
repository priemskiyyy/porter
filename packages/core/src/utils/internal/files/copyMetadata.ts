import type { FileMetadata } from "src/types/FileMetadata";

// A copy, frozen all the way down: the adapter keeps its object, the
// application gets one nobody can change.
export const copyMetadata = ({
  size,
  contentType,
  modified,
  custom,
}: FileMetadata): FileMetadata =>
  Object.freeze({
    size,
    contentType,
    modified: modified === null ? null : Object.freeze({ at: modified.at }),
    custom: Object.freeze({ ...custom }),
  });
