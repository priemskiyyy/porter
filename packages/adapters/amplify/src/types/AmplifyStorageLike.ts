import type { AmplifyBucket } from "src/types/AmplifyBucket";
import type { AmplifyPath } from "src/types/AmplifyPath";
import type { AmplifyTaskLike } from "src/types/AmplifyTaskLike";

// No `| undefined` on these optional fields: the SDK's own option types refuse one.
type BucketOption = { bucket?: AmplifyBucket };

/**
 * The aws-amplify/storage functions the adapter calls. Porter never imports
 * them and never configures Amplify: pass the ones your app imports, or the
 * whole module, after `Amplify.configure` ran.
 *
 * @example
 * ```ts
 * import { downloadData, getProperties, getUrl, uploadData } from "aws-amplify/storage";
 *
 * const sdk: AmplifyStorageLike = { uploadData, getProperties, downloadData, getUrl };
 * ```
 */
export type AmplifyStorageLike = {
  uploadData: (input: {
    path: AmplifyPath;
    data: Blob | Uint8Array;
    options: BucketOption & {
      contentType?: string;
      metadata: Record<string, string>;
      preventOverwrite: boolean;
      onProgress: (event: { transferredBytes: number }) => void;
      /** Unique to one Porter write and the same on every attempt of it: the SDK only hashes it into its resumable-uploads cache key. */
      porterWrite: string;
    };
  }) => AmplifyTaskLike<{ contentType?: string | undefined }>;
  getProperties: (input: {
    path: AmplifyPath;
    options: BucketOption;
  }) => Promise<{
    size?: number | undefined;
    contentType?: string | undefined;
    lastModified?: Date | undefined;
    metadata?: Record<string, string> | undefined;
  }>;
  downloadData: (input: {
    path: AmplifyPath;
    options: BucketOption & { bytesRange: { start: number; end: number } };
  }) => AmplifyTaskLike<{ body: { blob: () => Promise<Blob> } }>;
  getUrl: (input: {
    path: AmplifyPath;
    options: BucketOption & {
      expiresIn: number;
      validateObjectExistence: boolean;
    };
  }) => Promise<{ url: { href: string }; expiresAt: Date }>;
};
