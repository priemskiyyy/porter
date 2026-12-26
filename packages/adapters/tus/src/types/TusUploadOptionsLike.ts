import type { TusErrorLike } from "src/types/TusErrorLike";
import type { TusRequestLike } from "src/types/TusRequestLike";

/**
 * The options the adapter hands tus-js-client's `Upload` for one attempt.
 * Porter owns retries and the session remembers the upload URL, so the SDK
 * never retries and stores no fingerprint.
 *
 * @example
 * ```ts
 * const upload = new sdk.Upload(file, { endpoint, uploadUrl: null, retryDelays: null, ...callbacks });
 * ```
 */
export type TusUploadOptionsLike = {
  endpoint: string;
  /** The upload an earlier attempt created, so this one resumes it. */
  uploadUrl: string | null;
  metadata: Record<string, string>;
  headers: Record<string, string>;
  // Left out rather than undefined: the SDK spreads its options over its defaults.
  chunkSize?: number;
  retryDelays: null;
  storeFingerprintForResuming: false;
  /** Runs before every request; throwing stops it from being sent. */
  onBeforeRequest: (request: TusRequestLike) => void;
  onUploadUrlAvailable: () => void;
  onProgress: (bytesSent: number, bytesTotal: number) => void;
  onSuccess: () => void;
  onError: (error: TusErrorLike) => void;
};
