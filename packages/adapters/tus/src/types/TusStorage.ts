import type {
  StorageAdapter,
  WriteMode,
  WriteOperation,
} from "@priemskiyyy/porter";

import type { TusLike } from "src/types/TusLike";

/**
 * A write-only storage on a tus server: Blobs, bytes and React Native file
 * URIs, in the modes the server enforces. tus has no read, stat or remove.
 *
 * @example
 * ```ts
 * const videos: TusStorage<typeof tusClient, "upsert"> = tus({ sdk: tusClient, endpoint, modes: ["upsert"] });
 * ```
 */
export type TusStorage<
  TSdk extends TusLike,
  TMode extends WriteMode,
> = StorageAdapter<
  TSdk,
  { write: WriteOperation<"blob" | "bytes" | "uri", TMode> }
>;
