import type { AdapterCommit } from "src/types/AdapterCommit";
import type { AttemptContext } from "src/types/AttemptContext";

/**
 * One write's life on the adapter side. `run` sends the file until the
 * provider committed it, once per attempt until one resolves, and Porter
 * never calls it again after that. `dispose` runs once, after the last
 * attempt settled, to release what the session holds.
 *
 * @example
 * ```ts
 * const createSession = (request: WriteRequest): WriteSession => ({
 *   run: async (context) => {
 *     const receipt = await send(request, context);
 *
 *     return {
 *       metadata: getMetadata(receipt),
 *       confirm: ({ signal }) => api.uploads.confirm(receipt, { signal }),
 *     };
 *   },
 * });
 * ```
 */
export type WriteSession = {
  run: (context: AttemptContext) => Promise<AdapterCommit>;
  dispose?: (() => void | Promise<void>) | undefined;
};
