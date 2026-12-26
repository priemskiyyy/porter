import type { ExpoFileSystemLike } from "src/types/ExpoFileSystemLike";

/**
 * The expo-file-system module the transport's upload tasks come from.
 *
 * @example
 * ```ts
 * const transport = expoTransport({ sdk: FileSystem });
 * ```
 */
export type ExpoTransportOptions = {
  sdk: ExpoFileSystemLike;
};
