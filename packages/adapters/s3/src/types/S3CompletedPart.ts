/**
 * A part S3 acknowledged, as `CompleteMultipartUpload` lists it.
 *
 * @example
 * ```ts
 * const parts: S3CompletedPart[] = [{ partNumber: 1, etag: '"3858f62230ac3c915f300c664312c11f"' }];
 * ```
 */
export type S3CompletedPart = {
  partNumber: number;
  /** The part's `ETag` header as S3 sent it, quotes included. */
  etag: string;
};
