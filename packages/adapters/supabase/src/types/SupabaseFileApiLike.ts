import type { SupabaseErrorLike } from "src/types/SupabaseErrorLike";

type Answer<TData> =
  { data: TData; error: null } | { data: null; error: SupabaseErrorLike };

type UploadOptions = {
  contentType: string;
  upsert: boolean;
  metadata?: Record<string, string>;
  headers?: Record<string, string>;
};

type ObjectInfo = {
  size?: number | undefined;
  contentType?: string | undefined;
  lastModified?: string | undefined;
  metadata?:
    Record<string, string | number | boolean | object | null> | undefined;
};

/**
 * The part of supabase-js's `StorageFileApi`, one bucket's files, the adapter
 * calls. Every method answers `{ data, error }`.
 *
 * @example
 * ```ts
 * const photos: SupabaseFileApiLike = client.storage.from("photos");
 * ```
 */
export type SupabaseFileApiLike = {
  upload(
    path: string,
    body: Blob | Uint8Array,
    options: UploadOptions,
  ): Promise<Answer<{ path: string }>>;
  download(
    path: string,
    options: undefined,
    parameters: { signal: AbortSignal; cache: "no-cache" },
  ): PromiseLike<Answer<Blob>>;
  info(path: string): Promise<Answer<ObjectInfo>>;
  remove(paths: string[]): Promise<Answer<Array<{ name: string }>>>;
  createSignedUrl(
    path: string,
    expiresIn: number,
  ): Promise<Answer<{ signedUrl: string }>>;
};
