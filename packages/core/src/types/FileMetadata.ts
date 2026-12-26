/**
 * What a provider reports about a stored file. A fact the provider does not
 * report is `null`, never guessed.
 *
 * @example
 * ```ts
 * const metadata: FileMetadata = {
 *   size: 1_024,
 *   contentType: "image/jpeg",
 *   modified: { at: 1_760_000_000_000 },
 *   custom: { album: "summer" },
 * };
 * ```
 */
export type FileMetadata = {
  size: number | null;
  contentType: string | null;
  /** Epoch milliseconds of the last change, when the provider reports one. */
  modified: { at: number } | null;
  custom: Record<string, string>;
};
