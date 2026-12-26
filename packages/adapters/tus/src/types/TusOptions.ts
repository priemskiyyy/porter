import type { WriteMode, WriteRequest } from "@priemskiyyy/porter";

import type { TusLike } from "src/types/TusLike";

/**
 * Where a tus storage uploads and what each upload carries. `metadata` and
 * `headers` run once per attempt, so a header can carry a fresh token.
 *
 * @example
 * ```ts
 * const options: TusOptions<typeof tusClient, "create" | "upsert"> = {
 *   sdk: tusClient,
 *   endpoint: "https://tus.example/files/",
 *   modes: ["create", "upsert"],
 *   headers: ({ mode }) => ({ "x-upsert": mode === "upsert" ? "true" : "false" }),
 * };
 * ```
 */
export type TusOptions<TSdk extends TusLike, TMode extends WriteMode> = {
  sdk: TSdk;
  /** The server's creation URL. */
  endpoint: string;
  /** The modes your server enforces. List `create` only if it refuses to replace a file. */
  modes: [TMode, ...TMode[]];
  /** The upload's tus metadata; `filename`, `filetype` and `key` by default. */
  metadata?:
    | ((
        request: WriteRequest<"blob" | "bytes" | "uri", TMode>,
      ) => Record<string, string>)
    | undefined;
  /** Headers for every request of an attempt, such as `authorization`. */
  headers?:
    | ((
        request: WriteRequest<"blob" | "bytes" | "uri", TMode>,
      ) => Record<string, string>)
    | undefined;
  /** Bytes per request; the whole file in one request by default. */
  chunkSize?: number | undefined;
};
