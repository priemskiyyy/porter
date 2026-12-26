import type { TusUploadOptionsLike } from "src/types/TusUploadOptionsLike";

/**
 * The part of tus-js-client's `Upload` the adapter uses: one per attempt,
 * started once, and aborted without terminating when the write is cancelled.
 * The file is a Blob, or React Native's `{ uri, name, type }`.
 *
 * @example
 * ```ts
 * const upload: TusUploadLike = new tusClient.Upload(blob, options);
 *
 * upload.start();
 * ```
 */
// A class declaration, so its file parameter compares both ways: the SDK's
// types leave out the React Native `{ uri }` file its reader accepts.
export declare class TusUploadLike {
  constructor(file: object, options: TusUploadOptionsLike);
  /** The upload's URL once the server created or confirmed it. */
  url: string | null;
  start(): void;
  abort(shouldTerminate: boolean): void;
}
