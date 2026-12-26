import { PorterError } from "@priemskiyyy/porter";
import type {
  HttpContext,
  HttpRequest,
  HttpResponse,
  HttpTransport,
} from "@priemskiyyy/porter";

type Handler = (
  request: HttpRequest,
  context: HttpContext<"bytes" | "blob">,
) => HttpResponse | "NETWORK";

// A transport that answers in process, as a provider would, and records what
// was sent. It honors an aborted signal before answering, as XHR does.
export const createFakeTransport = (
  handler: Handler = () => ({ status: 200, headers: {}, body: "" }),
) => {
  const sent: Array<{ request: HttpRequest; contentType: string | null }> = [];

  const transport: HttpTransport<"bytes" | "blob"> = {
    sources: ["bytes", "blob"],
    send: async (request, context) => {
      if (context.signal.aborted) {
        throw new PorterError({ code: "CANCELLED" });
      }

      sent.push({ request, contentType: context.contentType });
      context.progress(context.source.size ?? 0, context.source.size);

      const answer = handler(request, context);

      if (answer === "NETWORK") {
        throw new PorterError({ code: "NETWORK" });
      }

      return answer;
    },
  };

  return { transport, sent };
};
