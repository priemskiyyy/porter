import type { FileMetadata } from "@priemskiyyy/porter";

// The file system keeps no custom metadata and no written type: a File's type
// is the browser's own guess from the name, or empty.
export const getMetadata = (file: File): FileMetadata => ({
  size: file.size,
  contentType: file.type === "" ? null : file.type,
  modified: { at: file.lastModified },
  custom: {},
});
