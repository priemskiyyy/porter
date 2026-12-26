import { PorterError } from "@priemskiyyy/porter";
import type {
  SourceKind,
  WriteMode,
  WriteRequest,
  WriteSession,
} from "@priemskiyyy/porter";

import type { GcsOptions } from "src/types/GcsOptions";
import type { GcsStorage } from "src/types/GcsStorage";
import type { GcsUploadIntent } from "src/types/GcsUploadIntent";
import { CHUNK_ALIGNMENT, DEFAULT_CHUNK_SIZE } from "src/utils/constants/gcs";
import { createResumableSession } from "src/utils/createResumableSession";

// The last chunk must say the total, so a source that cannot tell its size
// has no way to finish; it is refused before a session is opened.
const refuseUnknownSize = async (): Promise<never> => {
  throw new PorterError({
    code: "UNSUPPORTED",
    message:
      "A resumable upload to Cloud Storage needs the file's size: pass it as source.uri(uri, { size }).",
  });
};

/**
 * Resumable uploads to Google Cloud Storage through your backend, which opens
 * each upload and hands the client only its session URI, so credentials never
 * reach it. The file goes up in chunks, and a retry resumes from the offset
 * the bucket reports instead of sending the file again.
 *
 * @example
 * ```ts
 * const videos = gcs({
 *   transport: xhrTransport(),
 *   modes: ["create"],
 *   open: (intent, { signal }) => api.uploads.resumable(intent, { signal }),
 * });
 * ```
 */
export const gcs = <TSource extends SourceKind, TMode extends WriteMode>({
  transport,
  modes,
  open,
  complete,
  chunkSize = DEFAULT_CHUNK_SIZE,
}: GcsOptions<TSource, TMode>): GcsStorage<TSource, TMode> => {
  // Also refuses NaN and Infinity, whose remainder is NaN.
  if (!(chunkSize > 0 && chunkSize % CHUNK_ALIGNMENT === 0)) {
    throw new PorterError({
      code: "INVALID_CONFIGURATION",
      message:
        "chunkSize must be a positive multiple of 262,144 bytes (256 KiB), the chunk sizes Cloud Storage accepts.",
    });
  }

  const createSession = ({
    key,
    mode,
    source,
    metadata,
  }: WriteRequest<TSource, TMode>): WriteSession => {
    if (source.size === null) {
      return { run: refuseUnknownSize };
    }

    const intent: GcsUploadIntent<TMode> = Object.freeze({
      key,
      mode,
      size: source.size,
      contentType: metadata.contentType,
      custom: metadata.custom,
    });

    return createResumableSession({
      transport,
      open,
      complete,
      intent,
      source,
      chunkSize,
    });
  };

  const storage: GcsStorage<TSource, TMode> = {
    name: "gcs",
    native: null,
    operations: {
      write: { sources: transport.sources, modes, createSession },
    },
  };

  return Object.freeze(storage);
};
