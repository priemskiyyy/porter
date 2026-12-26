import type { WriteMode } from "@priemskiyyy/porter";

/**
 * What your backend signs a request for: the key, the mode it must enforce,
 * and what the application says about the file.
 *
 * @example
 * ```ts
 * const prepare = (intent: HttpUploadIntent, { signal }: { signal: AbortSignal }) =>
 *   api.uploads.sign(intent, { signal });
 * ```
 */
export type HttpUploadIntent<TMode extends WriteMode = WriteMode> = {
  key: string;
  mode: TMode;
  /** Bytes, when the source knows them. */
  size: number | null;
  contentType: string | null;
  custom: Record<string, string>;
};
