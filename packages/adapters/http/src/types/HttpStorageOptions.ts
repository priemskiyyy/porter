import type {
  FileMetadata,
  HttpTransport,
  SourceKind,
  WriteMode,
} from "@priemskiyyy/porter";
import type { HttpUploadIntent } from "src/types/HttpUploadIntent";
import type { HttpUploadPlan } from "src/types/HttpUploadPlan";
import type { HttpUploadReceipt } from "src/types/HttpUploadReceipt";

/**
 * A storage behind your own backend. Credentials never reach the client: the
 * backend signs one request per attempt and, optionally, confirms it.
 *
 * @example
 * ```ts
 * const options: HttpStorageOptions<"bytes" | "blob", "create"> = {
 *   transport: xhrTransport(),
 *   modes: ["create"],
 *   prepare: (intent, { signal }) => api.uploads.sign(intent, { signal }),
 * };
 * ```
 */
export type HttpStorageOptions<
  TSource extends SourceKind,
  TMode extends WriteMode,
> = {
  transport: HttpTransport<TSource>;
  /** The modes your backend enforces. List `create` only if it refuses to overwrite. */
  modes: [TMode, ...TMode[]];
  /**
   * Asks your backend for a signed request, for every attempt. Throw a
   * `PorterError` to say why it refused; anything else fails as `PROVIDER`.
   */
  prepare: (
    intent: HttpUploadIntent<TMode>,
    context: { signal: AbortSignal },
  ) => Promise<HttpUploadPlan>;
  /**
   * Tells your backend the provider kept the file, and answers its metadata.
   * Porter calls it again, and sends no file again, when it throws a
   * `PorterError` with `NETWORK`, `RATE_LIMITED` or `UNAVAILABLE`. Anything
   * else fails as `PROVIDER`, with the file committed.
   */
  complete?:
    | ((
        receipt: HttpUploadReceipt<TMode>,
        context: { signal: AbortSignal },
      ) => Promise<FileMetadata>)
    | undefined;
  /** The most of the response body to keep, 65,536 characters by default. A transport counts them as `String.length` does, not in bytes. */
  response?: { maximum?: number | undefined } | undefined;
};
