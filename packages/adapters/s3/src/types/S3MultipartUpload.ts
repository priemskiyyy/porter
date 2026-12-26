import type { WriteMode } from "@priemskiyyy/porter";

import type { S3UploadIntent } from "src/types/S3UploadIntent";

/**
 * One multipart upload your backend created, by the `UploadId` S3 gave it.
 *
 * @example
 * ```ts
 * const abort = ({ intent, uploadId }: S3MultipartUpload) =>
 *   api.uploads.multipart.abort({ key: intent.key, uploadId });
 * ```
 */
export type S3MultipartUpload<TMode extends WriteMode = WriteMode> = {
  intent: S3UploadIntent<TMode>;
  uploadId: string;
};
