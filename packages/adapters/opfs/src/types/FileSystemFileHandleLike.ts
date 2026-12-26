import type { FileSystemWritableFileStreamLike } from "src/types/FileSystemWritableFileStreamLike";

/**
 * The part of a `FileSystemFileHandle` the adapter uses.
 *
 * @example
 * ```ts
 * const handle: FileSystemFileHandleLike = await folder.getFileHandle("note.txt");
 * ```
 */
export type FileSystemFileHandleLike = {
  getFile: () => Promise<File>;
  /** Missing before Safari 26, where a write fails with `UNSUPPORTED`. */
  createWritable?:
    (() => Promise<FileSystemWritableFileStreamLike>) | undefined;
};
