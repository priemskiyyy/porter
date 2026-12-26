import { source } from "@priemskiyyy/porter";
import type { Source } from "@priemskiyyy/porter";
import * as FileSystem from "expo-file-system";

/** A picked file, as a picker hands it over: the bytes on disk, by URI, under a name of its own. */
export const getFileSource = (
  bytes: Uint8Array,
  hints: { name: string; contentType: string },
): Source<"uri"> => {
  const file = new FileSystem.File(
    FileSystem.Paths.cache,
    `porter-device-${Math.random().toString(36).slice(2)}-${hints.name}`,
  );

  file.write(bytes);

  return source.uri(file.uri, { ...hints, size: bytes.length });
};
