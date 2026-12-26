import type { FileSystemDirectoryHandleLike } from "src/types/FileSystemDirectoryHandleLike";

/**
 * The part of the browser's `StorageManager` the adapter uses: the root of
 * the origin private file system. Pass `navigator.storage`, which exists only
 * in a secure context.
 *
 * @example
 * ```ts
 * const drafts = opfs({ sdk: navigator.storage, directory: "drafts" });
 * ```
 */
export type StorageManagerLike = {
  getDirectory: () => Promise<FileSystemDirectoryHandleLike>;
};
