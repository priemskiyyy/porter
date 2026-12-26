import type { FileMetadata, WriteMode } from "@priemskiyyy/porter";

import type { S3MultipartReceipt } from "src/types/S3MultipartReceipt";
import type { S3MultipartUpload } from "src/types/S3MultipartUpload";
import type { S3PartIntent } from "src/types/S3PartIntent";
import type { S3UploadIntent } from "src/types/S3UploadIntent";
import type { S3UploadPlan } from "src/types/S3UploadPlan";

/**
 * The multipart protocol through your backend: it creates the upload, signs
 * each part, and completes or aborts it. Throw a `PorterError` from any of
 * them to say why the backend refused; anything else fails as `PROVIDER`.
 *
 * @example
 * ```ts
 * const multipart: S3MultipartOptions = {
 *   create: (intent, { signal }) => api.uploads.multipart.create(intent, { signal }),
 *   signPart: (part, { signal }) => api.uploads.multipart.signPart(part, { signal }),
 *   complete: (receipt, { signal }) => api.uploads.multipart.complete(receipt, { signal }),
 *   abort: (upload) => api.uploads.multipart.abort(upload),
 * };
 * ```
 */
export type S3MultipartOptions<TMode extends WriteMode = WriteMode> = {
  /** Bytes from which a source of known size goes up in parts, 100 MiB by default. */
  threshold?: number | undefined;
  /**
   * Bytes per part, 8 MiB by default, from 5 MiB to 5 GiB. A source that
   * would need more than 10,000 parts gets larger ones.
   */
  partSize?: number | undefined;
  /** Runs `CreateMultipartUpload`, once per transfer, and answers its `UploadId`. */
  create: (
    intent: S3UploadIntent<TMode>,
    context: { signal: AbortSignal },
  ) => Promise<{ uploadId: string }>;
  /** Presigns the `UploadPart` of one part. */
  signPart: (
    part: S3PartIntent<TMode>,
    context: { signal: AbortSignal },
  ) => Promise<S3UploadPlan>;
  /**
   * Runs `CompleteMultipartUpload` and answers the object's metadata. The
   * object exists only once it succeeded; send `If-None-Match: *` with it for
   * `create`.
   */
  complete: (
    receipt: S3MultipartReceipt<TMode>,
    context: { signal: AbortSignal },
  ) => Promise<FileMetadata>;
  /**
   * Runs `AbortMultipartUpload` for an upload the transfer created and never
   * completed. It runs after the transfer ended, so it has no signal; a
   * rejection is reported as a `cleanup-failed` diagnostic.
   */
  abort: (upload: S3MultipartUpload<TMode>) => Promise<void>;
};
