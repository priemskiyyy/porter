import type { XMLHttpRequestLike } from "src/types/XMLHttpRequestLike";

/**
 * Where requests come from: the platform's XMLHttpRequest by default.
 *
 * @example
 * ```ts
 * const transport = xhrTransport({ create: () => new XMLHttpRequest() });
 * ```
 */
export type XhrTransportOptions = {
  create?: (() => XMLHttpRequestLike) | undefined;
};
