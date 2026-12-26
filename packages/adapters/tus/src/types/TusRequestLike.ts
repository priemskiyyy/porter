/**
 * What the adapter reads of a request tus-js-client is about to send: its
 * method, and the headers the SDK already set on it.
 *
 * @example
 * ```ts
 * const isCreation = request.getMethod() === "POST";
 * ```
 */
export type TusRequestLike = {
  getMethod: () => string;
  getHeader: (name: string) => string | undefined;
};
