import type { WriteMode } from "@priemskiyyy/porter";

/**
 * What your backend signs for: the key, the mode it must enforce, and what
 * the application says about the file. Every request of one multipart upload
 * carries the same intent.
 *
 * @example
 * ```ts
 * const sign = (intent: S3UploadIntent, { signal }: { signal: AbortSignal }) =>
 *   api.uploads.presign(intent, { signal });
 * ```
 */
export type S3UploadIntent<TMode extends WriteMode = WriteMode> = {
  key: string;
  mode: TMode;
  /** Bytes, when the source knows them. */
  size: number | null;
  contentType: string | null;
  custom: Record<string, string>;
};
