import type { SupabaseFileApiLike } from "src/types/SupabaseFileApiLike";

/**
 * The part of supabase-js's storage client the adapter uses: `from(bucket)`.
 * Porter never imports supabase-js; pass the `supabase.storage` your app
 * already created and signed in.
 *
 * @example
 * ```ts
 * const client = createClient(url, publishableKey);
 * const photos = supabase({ sdk: client.storage, bucket: "photos" });
 * ```
 */
export type SupabaseStorageLike = {
  from(bucket: string): SupabaseFileApiLike;
};
