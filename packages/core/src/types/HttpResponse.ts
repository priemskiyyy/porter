/**
 * A transport's answer. Header names are lowercase; a header the browser
 * hides behind CORS is simply absent. `body` is cut at the response limit.
 *
 * @example
 * ```ts
 * const etag = response.headers["etag"] ?? null;
 * ```
 */
export type HttpResponse = {
  status: number;
  headers: Record<string, string>;
  body: string;
};
