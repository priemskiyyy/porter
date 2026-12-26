/**
 * What the adapter reads of an error tus-js-client reports. A `DetailedError`
 * names the request that failed and, when one arrived, its response; an error
 * raised before any request carries neither.
 *
 * @example
 * ```ts
 * const status = error.originalResponse?.getStatus() ?? null;
 * ```
 */
export type TusErrorLike = Error & {
  originalRequest?: { getMethod: () => string } | null | undefined;
  originalResponse?: { getStatus: () => number } | null | undefined;
};
