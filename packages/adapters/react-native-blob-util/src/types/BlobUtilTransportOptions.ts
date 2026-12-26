import type { BlobUtilLike } from "src/types/BlobUtilLike";

/**
 * The react-native-blob-util module the transport's requests come from.
 *
 * @example
 * ```ts
 * const transport = blobUtilTransport({ sdk: ReactNativeBlobUtil });
 * ```
 */
export type BlobUtilTransportOptions = {
  sdk: BlobUtilLike;
};
