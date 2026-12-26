import type {
  FileMetadata,
  HttpTransport,
  SourceKind,
  WriteMode,
} from "@priemskiyyy/porter";

import type { S3MultipartOptions } from "src/types/S3MultipartOptions";
import type { S3UploadIntent } from "src/types/S3UploadIntent";
import type { S3UploadPlan } from "src/types/S3UploadPlan";
import type { S3UploadReceipt } from "src/types/S3UploadReceipt";

/**
 * An S3 storage behind your own backend. Credentials never reach the client:
 * the backend signs every request, and the transport sends the bytes.
 *
 * @example
 * ```ts
 * const options: S3Options<"bytes" | "blob", "create"> = {
 *   transport: xhrTransport(),
 *   modes: ["create"],
 *   sign: (intent, { signal }) => api.uploads.presign(intent, { signal }),
 * };
 * ```
 */
export type S3Options<TSource extends SourceKind, TMode extends WriteMode> = {
  transport: HttpTransport<TSource>;
  /**
   * The modes your backend enforces. List `create` only if it signs
   * `If-None-Match: *`, or anything else that makes S3 refuse an existing key.
   */
  modes: [TMode, ...TMode[]];
  /**
   * Asks your backend for a presigned PUT or a POST policy form, for every
   * attempt of a single-request upload. Throw a `PorterError` to say why it
   * refused; anything else fails as `PROVIDER`.
   */
  sign: (
    intent: S3UploadIntent<TMode>,
    context: { signal: AbortSignal },
  ) => Promise<S3UploadPlan>;
  /** Uploads a source of known size at or above its threshold in parts. */
  multipart?: S3MultipartOptions<TMode> | undefined;
  /** Tells your backend S3 stored a single-request upload, and answers its metadata. */
  complete?:
    | ((
        receipt: S3UploadReceipt<TMode>,
        context: { signal: AbortSignal },
      ) => Promise<FileMetadata>)
    | undefined;
};
