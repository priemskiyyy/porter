/**
 * The part of supabase-js's `StorageError` the adapter reads. A
 * `StorageApiError` carries the HTTP `status` and the body's `statusCode` and
 * `code`; a `StorageUnknownError` carries what fetch rejected with.
 *
 * @example
 * ```ts
 * const { error } = await client.storage.from("photos").upload("cat.jpg", blob);
 * const refused: SupabaseErrorLike | null = error;
 * ```
 */
export type SupabaseErrorLike = Error & {
  status?: number | string | undefined;
  statusCode?: string | number | undefined;
  code?: string | undefined;
  originalError?: Error | undefined;
};
