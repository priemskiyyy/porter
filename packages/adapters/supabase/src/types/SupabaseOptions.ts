import type { SupabaseStorageLike } from "src/types/SupabaseStorageLike";

/**
 * Which bucket a Supabase storage owns, through the storage client your app
 * set up, and how long the URLs `access()` signs keep working.
 *
 * @example
 * ```ts
 * const options: SupabaseOptions<typeof client.storage> = {
 *   sdk: client.storage,
 *   bucket: "photos",
 *   access: { expiresIn: 600 },
 * };
 * ```
 */
export type SupabaseOptions<TSdk extends SupabaseStorageLike> = {
  /** Your app's `supabase.storage`. */
  sdk: TSdk;
  /** An existing bucket; every key is a path inside it. */
  bucket: string;
  access?:
    | {
        /** Whole seconds a signed URL works, 3,600 by default. */
        expiresIn?: number | undefined;
      }
    | undefined;
};
