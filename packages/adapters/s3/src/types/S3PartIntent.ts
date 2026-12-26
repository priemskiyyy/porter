import type { WriteMode } from "@priemskiyyy/porter";

import type { S3MultipartUpload } from "src/types/S3MultipartUpload";

/**
 * One part your backend presigns an `UploadPart` for.
 *
 * @example
 * ```ts
 * const signPart = ({ intent, uploadId, partNumber }: S3PartIntent, { signal }: { signal: AbortSignal }) =>
 *   api.uploads.multipart.signPart({ key: intent.key, uploadId, partNumber }, { signal });
 * ```
 */
export type S3PartIntent<TMode extends WriteMode = WriteMode> =
  S3MultipartUpload<TMode> & {
    /** From 1, in the order the parts are sent. */
    partNumber: number;
    /** Bytes in this part: the part size, or less for the last one. */
    size: number;
  };
