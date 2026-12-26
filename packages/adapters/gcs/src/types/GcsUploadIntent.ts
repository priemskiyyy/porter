import type { WriteMode } from "@priemskiyyy/porter";

/**
 * What your backend opens a resumable upload for: the key, the mode it must
 * enforce, and what the application says about the file. Every attempt of
 * one write carries the same intent.
 *
 * @example
 * ```ts
 * const open = (intent: GcsUploadIntent, { signal }: { signal: AbortSignal }) =>
 *   api.uploads.resumable(intent, { signal });
 * ```
 */
export type GcsUploadIntent<TMode extends WriteMode = WriteMode> = {
  key: string;
  mode: TMode;
  /** Bytes, for `X-Upload-Content-Length`: a resumable upload needs its total up front. */
  size: number;
  contentType: string | null;
  custom: Record<string, string>;
};
