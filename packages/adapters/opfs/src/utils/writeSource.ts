import { PorterError } from "@priemskiyyy/porter";
import type { AttemptContext, Source } from "@priemskiyyy/porter";

import type { FileSystemWritableFileStreamLike } from "src/types/FileSystemWritableFileStreamLike";
import { getChunk } from "src/utils/getChunk";
import { throwIfCancelled } from "src/utils/throwIfCancelled";

const readChunk = async (reader: ReadableStreamDefaultReader<Uint8Array>) => {
  try {
    return await reader.read();
  } catch (error) {
    throw new PorterError({
      code: "SOURCE_UNREADABLE",
      cause: error instanceof Error ? error : undefined,
    });
  }
};

// A Blob goes chunk by chunk, so it is never loaded whole and a cancel stops
// it between chunks.
export const writeSource = async (
  source: Source<"bytes" | "blob">,
  writable: FileSystemWritableFileStreamLike,
  { signal, progress }: Pick<AttemptContext, "signal" | "progress">,
) => {
  if (source.kind === "bytes") {
    await writable.write(source.bytes);
    progress(source.size, source.size);

    return;
  }

  const reader = source.blob.stream().getReader();
  let written = 0;
  let chunk = await readChunk(reader);

  while (!chunk.done) {
    throwIfCancelled(signal);
    await writable.write(getChunk(chunk.value));
    written += chunk.value.byteLength;
    progress(written, source.size);
    chunk = await readChunk(reader);
  }
};
