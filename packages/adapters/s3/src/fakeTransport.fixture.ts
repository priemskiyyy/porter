import { PorterError } from "@priemskiyyy/porter";
import type {
  HttpContext,
  HttpResponse,
  HttpTransport,
  SourceKind,
} from "@priemskiyyy/porter";

type Answer = HttpResponse | "NETWORK" | "UNSUPPORTED";

type Sent = {
  url: string;
  range: HttpContext<SourceKind>["range"];
  contentType: string | null;
};

// A transport that answers in process, as S3 would, and records every request
// with its byte range. It honors an aborted signal before sending, as XHR
// does, and reports progress halfway through each body and at its end. The
// script answers the nth request (from 1); any other one is stored with an
// ETag naming its place, "etag-<n>".
export const createFakeTransport = (
  script: Partial<Record<number, Answer>> = {},
) => {
  const sent: Sent[] = [];

  const transport: HttpTransport<SourceKind> = {
    sources: ["bytes", "blob", "uri"],
    send: async (request, context) => {
      if (context.signal.aborted) {
        throw new PorterError({ code: "CANCELLED" });
      }

      sent.push({
        url: request.url,
        range: context.range,
        contentType: context.contentType,
      });

      const length = context.range?.length ?? context.source.size ?? 0;

      context.progress(Math.floor(length / 2), length);
      context.progress(length, length);

      const answer = script[sent.length] ?? {
        status: 200,
        headers: { etag: `"etag-${sent.length}"` },
        body: "",
      };

      if (answer === "NETWORK") {
        throw new PorterError({ code: "NETWORK" });
      }

      if (answer === "UNSUPPORTED") {
        throw new PorterError({ code: "UNSUPPORTED" });
      }

      return answer;
    },
  };

  return { transport, sent };
};
