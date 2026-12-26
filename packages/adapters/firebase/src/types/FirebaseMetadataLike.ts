/**
 * The part of the SDK's `FullMetadata` the adapter reads.
 *
 * @example
 * ```ts
 * const metadata: FirebaseMetadataLike = await getMetadata(ref(storage, "cat.jpg"));
 * ```
 */
export type FirebaseMetadataLike = {
  size: number;
  contentType?: string | undefined;
  /** An ISO 8601 date string. */
  updated: string;
  customMetadata?: Record<string, string> | undefined;
};
