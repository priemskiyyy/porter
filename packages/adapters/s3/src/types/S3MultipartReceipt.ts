import type { WriteMode } from "@priemskiyyy/porter";

import type { S3CompletedPart } from "src/types/S3CompletedPart";
import type { S3MultipartUpload } from "src/types/S3MultipartUpload";

/**
 * Every part of one multipart upload, in order, for your backend to complete
 * it with.
 *
 * @example
 * ```ts
 * const complete = ({ intent, uploadId, parts }: S3MultipartReceipt, { signal }: { signal: AbortSignal }) =>
 *   api.uploads.multipart.complete({ key: intent.key, uploadId, parts }, { signal });
 * ```
 */
export type S3MultipartReceipt<TMode extends WriteMode = WriteMode> =
  S3MultipartUpload<TMode> & {
    parts: S3CompletedPart[];
  };
