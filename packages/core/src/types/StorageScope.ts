import type { FileReference } from "src/types/FileReference";
import type { StorageOperations } from "src/types/StorageOperations";

/**
 * A key prefix in one storage. A segment is nonempty and has no `/`, `\`,
 * NUL, `.` or `..`; anything else throws `INVALID_KEY` at once. A scope is an
 * address, not a permission.
 *
 * @example
 * ```ts
 * const summer = porter.storage("photos").scope("albums", "summer");
 * const cat = summer.file("cat.jpg");
 * ```
 */
export type StorageScope<TOperations extends StorageOperations> = {
  scope: (...segments: string[]) => StorageScope<TOperations>;
  file: (name: string) => FileReference<TOperations>;
};
