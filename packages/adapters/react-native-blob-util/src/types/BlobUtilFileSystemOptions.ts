import type { BlobUtilLike } from "src/types/BlobUtilLike";

/**
 * Which files a react-native-blob-util storage owns: one folder of the app's
 * document directory, `porter` by default.
 *
 * @example
 * ```ts
 * const drafts = blobUtilFileSystem({ sdk: ReactNativeBlobUtil, directory: "drafts" });
 * ```
 */
export type BlobUtilFileSystemOptions<TSdk extends BlobUtilLike> = {
  sdk: TSdk;
  /** A folder name, or a `/`-separated path of them, inside `fs.dirs.DocumentDir`: no empty, `.` or `..` part, no backslash and no control character. */
  directory?: string | undefined;
};
