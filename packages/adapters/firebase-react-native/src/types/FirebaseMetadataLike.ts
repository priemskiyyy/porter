/**
 * The part of the SDK's `FullMetadata` the adapter reads. iOS sends `null`
 * for an absent content type or custom metadata, and leaves out the size of
 * an empty object; Android leaves out what is absent.
 *
 * @example
 * ```ts
 * const metadata: FirebaseMetadataLike = { size: 5, contentType: "text/plain", updated: "2026-09-29T12:00:00Z" };
 * ```
 */
export type FirebaseMetadataLike = {
  size?: number | undefined;
  contentType?: string | null | undefined;
  /** An RFC 3339 time of the last change. */
  updated: string;
  customMetadata?: Record<string, string> | null | undefined;
};
