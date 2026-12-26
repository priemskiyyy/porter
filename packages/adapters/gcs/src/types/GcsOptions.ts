import type {
  FileMetadata,
  HttpTransport,
  SourceKind,
  WriteMode,
} from "@priemskiyyy/porter";

import type { GcsUploadIntent } from "src/types/GcsUploadIntent";
import type { GcsUploadReceipt } from "src/types/GcsUploadReceipt";

/**
 * A Google Cloud Storage bucket behind your own backend. Credentials never
 * reach the client: the backend opens each resumable upload, and the client
 * only ever holds its session URI.
 *
 * @example
 * ```ts
 * const options: GcsOptions<"bytes" | "blob", "create"> = {
 *   transport: xhrTransport(),
 *   modes: ["create"],
 *   open: (intent, { signal }) => api.uploads.resumable(intent, { signal }),
 * };
 * ```
 */
export type GcsOptions<TSource extends SourceKind, TMode extends WriteMode> = {
  /** Sends every request; it must honor `range`, as every Porter transport does. */
  transport: HttpTransport<TSource>;
  /**
   * The modes your backend enforces. List `create` only if it opens every
   * session with `ifGenerationMatch=0`, which makes Cloud Storage refuse to
   * replace a live object.
   */
  modes: [TMode, ...TMode[]];
  /**
   * Asks your backend to start a resumable upload and answers its session
   * URI, once per write and again only after that session expired. Throw a
   * `PorterError` to say why it refused; anything else fails as `PROVIDER`.
   */
  open: (
    intent: GcsUploadIntent<TMode>,
    context: { signal: AbortSignal },
  ) => Promise<{ url: string }>;
  /** Tells your backend Cloud Storage created the object, and answers its metadata. */
  complete?:
    | ((
        receipt: GcsUploadReceipt<TMode>,
        context: { signal: AbortSignal },
      ) => Promise<FileMetadata>)
    | undefined;
  /**
   * Bytes per request, 8 MiB by default. Cloud Storage takes every chunk but
   * the last in multiples of 256 KiB, so anything else throws.
   */
  chunkSize?: number | undefined;
};
