import type { HttpResponse, WriteMode } from "@priemskiyyy/porter";

import type { S3UploadIntent } from "src/types/S3UploadIntent";

/**
 * What S3 answered a single-request upload with, for your backend to confirm
 * it by.
 *
 * @example
 * ```ts
 * const complete = ({ intent, response }: S3UploadReceipt, { signal }: { signal: AbortSignal }) =>
 *   api.uploads.confirm({ key: intent.key, etag: response.headers["etag"] }, { signal });
 * ```
 */
export type S3UploadReceipt<TMode extends WriteMode = WriteMode> = {
  intent: S3UploadIntent<TMode>;
  response: HttpResponse;
};
