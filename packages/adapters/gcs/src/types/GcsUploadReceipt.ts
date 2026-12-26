import type { HttpResponse, WriteMode } from "@priemskiyyy/porter";

import type { GcsUploadIntent } from "src/types/GcsUploadIntent";

/**
 * What Cloud Storage answered the request that completed the upload, for
 * your backend to confirm it by. Its body is the object resource as JSON.
 *
 * @example
 * ```ts
 * const complete = ({ intent, response }: GcsUploadReceipt, { signal }: { signal: AbortSignal }) =>
 *   api.uploads.confirm({ key: intent.key, object: response.body }, { signal });
 * ```
 */
export type GcsUploadReceipt<TMode extends WriteMode = WriteMode> = {
  intent: GcsUploadIntent<TMode>;
  response: HttpResponse;
};
