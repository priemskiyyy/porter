/**
 * The part of a `FileSystemWritableFileStream` the adapter uses. What it
 * writes lands in the file only when `close()` resolves, and `abort()`
 * discards it.
 *
 * @example
 * ```ts
 * const writable: FileSystemWritableFileStreamLike = await handle.createWritable();
 * ```
 */
export type FileSystemWritableFileStreamLike = {
  write: (data: Uint8Array<ArrayBuffer>) => Promise<void>;
  close: () => Promise<void>;
  abort: () => Promise<void>;
};
