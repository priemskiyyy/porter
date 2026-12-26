import type { ExpoFileSystemLike } from "src/types/ExpoFileSystemLike";

/**
 * Which files an Expo storage owns: one folder of the app's document
 * directory, `porter` by default.
 *
 * @example
 * ```ts
 * const drafts = expoFileSystem({ sdk: FileSystem, directory: "drafts" });
 * ```
 */
export type ExpoFileSystemOptions<TSdk extends ExpoFileSystemLike> = {
  sdk: TSdk;
  /** A folder name, or a `/`-separated path of them, inside `Paths.document`: no empty, `.` or `..` part, no backslash and no control character. */
  directory?: string | undefined;
};
