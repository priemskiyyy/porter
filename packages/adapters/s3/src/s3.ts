import { PorterError } from "@priemskiyyy/porter";
import type {
  SourceKind,
  WriteMode,
  WriteRequest,
  WriteSession,
} from "@priemskiyyy/porter";

import type { S3Options } from "src/types/S3Options";
import type { S3Storage } from "src/types/S3Storage";
import type { S3UploadIntent } from "src/types/S3UploadIntent";
import {
  DEFAULT_MULTIPART_THRESHOLD,
  DEFAULT_PART_SIZE,
  MAXIMUM_PART_SIZE,
  MINIMUM_PART_SIZE,
} from "src/utils/constants/s3";
import { createMultipartSession } from "src/utils/createMultipartSession";
import { createSingleSession } from "src/utils/createSingleSession";

/**
 * Uploads to AWS S3, Cloudflare R2, MinIO or any S3-compatible store through
 * your backend, which signs every request, so credentials never reach the
 * client. A source below `multipart.threshold` goes up in one presigned
 * request; a larger one in parts, and a retry resumes after the last part S3
 * acknowledged.
 *
 * @example
 * ```ts
 * const photos = s3({
 *   transport: xhrTransport(),
 *   modes: ["create"],
 *   sign: (intent, { signal }) => api.uploads.presign(intent, { signal }),
 *   multipart: {
 *     create: (intent, { signal }) => api.uploads.multipart.create(intent, { signal }),
 *     signPart: (part, { signal }) => api.uploads.multipart.signPart(part, { signal }),
 *     complete: (receipt, { signal }) => api.uploads.multipart.complete(receipt, { signal }),
 *     abort: (upload) => api.uploads.multipart.abort(upload),
 *   },
 * });
 * ```
 */
export const s3 = <TSource extends SourceKind, TMode extends WriteMode>({
  transport,
  modes,
  sign,
  multipart,
  complete,
}: S3Options<TSource, TMode>): S3Storage<TSource, TMode> => {
  const threshold = multipart?.threshold ?? DEFAULT_MULTIPART_THRESHOLD;
  const partSize = multipart?.partSize ?? DEFAULT_PART_SIZE;

  if (
    !Number.isInteger(partSize) ||
    partSize < MINIMUM_PART_SIZE ||
    partSize > MAXIMUM_PART_SIZE
  ) {
    throw new PorterError({
      code: "INVALID_CONFIGURATION",
      message:
        "multipart.partSize must be a whole number of bytes from 5 MiB to 5 GiB, the part sizes S3 accepts.",
    });
  }

  const createSession = ({
    key,
    mode,
    source,
    metadata,
  }: WriteRequest<TSource, TMode>): WriteSession => {
    const intent: S3UploadIntent<TMode> = Object.freeze({
      key,
      mode,
      size: source.size,
      contentType: metadata.contentType,
      custom: metadata.custom,
    });

    if (
      multipart === undefined ||
      intent.size === null ||
      intent.size < threshold
    ) {
      return createSingleSession({ transport, sign, complete, intent, source });
    }

    return createMultipartSession({
      transport,
      multipart,
      intent,
      source,
      size: intent.size,
      partSize,
    });
  };

  const storage: S3Storage<TSource, TMode> = {
    name: "s3",
    native: null,
    operations: {
      write: { sources: transport.sources, modes, createSession },
    },
  };

  return Object.freeze(storage);
};
