import type { HttpResponse, WriteMode } from "@priemskiyyy/porter";

import type { HttpUploadIntent } from "src/types/HttpUploadIntent";

/**
 * What the provider answered, for your backend to confirm the upload by.
 *
 * @example
 * ```ts
 * const complete = ({ intent, response }: HttpUploadReceipt, { signal }: { signal: AbortSignal }) =>
 *   api.uploads.confirm({ key: intent.key, etag: response.headers["etag"] }, { signal });
 * ```
 */
export type HttpUploadReceipt<TMode extends WriteMode = WriteMode> = {
  intent: HttpUploadIntent<TMode>;
  response: HttpResponse;
};
