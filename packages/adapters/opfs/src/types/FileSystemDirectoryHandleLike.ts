import type { FileSystemFileHandleLike } from "src/types/FileSystemFileHandleLike";

/**
 * The part of a `FileSystemDirectoryHandle` the adapter uses.
 *
 * @example
 * ```ts
 * const root: FileSystemDirectoryHandleLike = await navigator.storage.getDirectory();
 * ```
 */
export type FileSystemDirectoryHandleLike = {
  getDirectoryHandle: (
    name: string,
    options?: { create?: boolean },
  ) => Promise<FileSystemDirectoryHandleLike>;
  getFileHandle: (
    name: string,
    options?: { create?: boolean },
  ) => Promise<FileSystemFileHandleLike>;
  removeEntry: (name: string) => Promise<void>;
};
