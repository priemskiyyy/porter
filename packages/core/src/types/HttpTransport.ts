import type { HttpContext } from "src/types/HttpContext";
import type { HttpRequest } from "src/types/HttpRequest";
import type { HttpResponse } from "src/types/HttpResponse";
import type { SourceKind } from "src/types/SourceKind";

/**
 * Sends one request with a source as its body, on one platform: XHR in a
 * browser or React Native, an upload task in Expo. An adapter that speaks
 * HTTP takes one, so no platform is built into Porter. A transport answers
 * every status and leaves its meaning to the adapter. It throws `NETWORK` or
 * `CANCELLED` only when no response arrived and bytes may have left; a request
 * it could not make at all, such as one the platform cannot encode or a source
 * it cannot read, throws another code before anything is sent, and the adapter
 * then knows the destination is untouched. `testHttpTransport` from
 * `@priemskiyyy/porter/testing` proves a transport keeps this contract.
 *
 * @example
 * ```ts
 * const storage = http({ transport: xhrTransport(), modes: ["create"], prepare });
 * ```
 */
export type HttpTransport<TSource extends SourceKind> = {
  sources: [TSource, ...TSource[]];
  // Method syntax, so a transport for fewer kinds fits where any is accepted.
  send(
    request: HttpRequest,
    context: HttpContext<TSource>,
  ): Promise<HttpResponse>;
};
