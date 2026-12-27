import { PorterError } from "@priemskiyyy/porter";
import type {
  HttpContext,
  HttpRequest,
  HttpResponse,
  HttpTransport,
} from "@priemskiyyy/porter";
import type { XhrTransportOptions } from "src/types/XhrTransportOptions";
import { getBody } from "src/utils/getBody";
import { getForbiddenHeader } from "src/utils/getForbiddenHeader";
import { getRawContentType } from "src/utils/getRawContentType";
import { getResponseHeaders } from "src/utils/getResponseHeaders";
import { getUnsentError } from "src/utils/getUnsentError";
import { isReactNativeFormData } from "src/utils/isReactNativeFormData";

/**
 * Sends a request body with XMLHttpRequest, the one browser API that reports
 * upload progress, and React Native's as well. It sends bytes and Blobs, whole
 * or one range at a time; a React Native file URI goes through the Expo
 * transport instead.
 *
 * @example
 * ```ts
 * const uploads = http({ transport: xhrTransport(), modes: ["create"], prepare });
 * ```
 */
export const xhrTransport = ({
  create = () => new XMLHttpRequest(),
}: XhrTransportOptions = {}): HttpTransport<"bytes" | "blob"> =>
  Object.freeze({
    sources: ["bytes", "blob"],
    send: (
      request: HttpRequest,
      context: HttpContext<"bytes" | "blob">,
    ): Promise<HttpResponse> =>
      new Promise((resolve, reject) => {
        const { signal, contentType, progress, response } = context;
        const forbidden = getForbiddenHeader(request.headers);

        if (forbidden !== null) {
          reject(
            new PorterError({
              code: "UNSUPPORTED",
              message: `A browser cannot send the signed header ${forbidden}.`,
            }),
          );

          return;
        }

        if (request.kind === "form" && isReactNativeFormData()) {
          reject(
            new PorterError({
              code: "UNSUPPORTED",
              message:
                "React Native's FormData sends a file part built in JavaScript empty: send the body raw, or use expoTransport.",
            }),
          );

          return;
        }

        if (signal.aborted) {
          reject(new PorterError({ code: "CANCELLED" }));

          return;
        }

        let xhr: ReturnType<typeof create>;
        let body: ReturnType<typeof getBody>;

        try {
          xhr = create();
          xhr.open(request.method, request.url);

          for (const [name, value] of Object.entries(request.headers)) {
            xhr.setRequestHeader(name, value);
          }

          const rawContentType = getRawContentType(request, contentType);

          if (rawContentType !== null) {
            xhr.setRequestHeader("Content-Type", rawContentType);
          }

          body = getBody(request, context);
        } catch (error) {
          reject(getUnsentError(error));

          return;
        }

        const handleAbort = () => {
          xhr.abort();
        };

        const settle = () => {
          signal.removeEventListener("abort", handleAbort);
        };

        const handleFailure = () => {
          settle();
          reject(new PorterError({ code: "NETWORK" }));
        };

        xhr.upload.addEventListener("progress", (event) => {
          progress(event.loaded, event.lengthComputable ? event.total : null);
        });
        xhr.addEventListener("load", () => {
          // Firefox fires load with status 0 after repeated connection resets.
          if (xhr.status === 0) {
            handleFailure();

            return;
          }

          settle();
          resolve(
            Object.freeze({
              status: xhr.status,
              headers: getResponseHeaders(xhr.getAllResponseHeaders()),
              body: xhr.responseText.slice(0, response.maximum),
            }),
          );
        });
        xhr.addEventListener("error", handleFailure);
        // React Native reports a native timeout as this event while xhr.timeout is unset.
        xhr.addEventListener("timeout", handleFailure);
        xhr.addEventListener("abort", () => {
          settle();
          reject(new PorterError({ code: "CANCELLED" }));
        });
        signal.addEventListener("abort", handleAbort, { once: true });

        try {
          xhr.send(body);
        } catch (error) {
          settle();
          reject(getUnsentError(error));
        }
      }),
  });
