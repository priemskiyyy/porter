import { createServer } from "node:http";
import type {
  IncomingHttpHeaders,
  IncomingMessage,
  ServerResponse,
} from "node:http";
import type { z } from "zod";
import { readBody } from "porter-integration/backend/readBody";
import { echoAnswer, readJson } from "porter-integration/backend/requests";

type EchoAnswer = z.infer<typeof echoAnswer>;

type RecordedFile = {
  field: string;
  name: string;
  type: string | null;
  bytes: number[];
};

type RecordedRequest = {
  method: string;
  url: string;
  headers: Record<string, string>;
  body:
    | { kind: "raw"; bytes: number[] }
    | { kind: "form"; fields: Record<string, string>; file: RecordedFile };
};

const DEFAULT_ANSWER: EchoAnswer = {
  kind: "respond",
  status: 200,
  headers: {},
  body: "",
};

// No connection is reused: Chromium resends a request whose reused
// connection dropped, and a dropped request must stay dropped.
const CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, PUT, PATCH, HEAD, OPTIONS",
  connection: "close",
};

const EMPTY_FILE: RecordedFile = { field: "", name: "", type: null, bytes: [] };

const getHeaders = (headers: IncomingHttpHeaders) =>
  Object.fromEntries(
    Object.entries(headers).flatMap(([name, value]): [string, string][] => {
      if (value === undefined) {
        return [];
      }

      return [[name, Array.isArray(value) ? value.join(", ") : value]];
    }),
  );

const getBody = async (
  contentType: string | undefined,
  bytes: Buffer<ArrayBuffer>,
): Promise<RecordedRequest["body"]> => {
  if (contentType?.startsWith("multipart/form-data") !== true) {
    return { kind: "raw", bytes: [...bytes] };
  }

  const form = await new Response(bytes, {
    headers: { "content-type": contentType },
  }).formData();

  const fields: Record<string, string> = {};
  let file = EMPTY_FILE;

  for (const [field, value] of form) {
    if (typeof value === "string") {
      fields[field] = value;
      continue;
    }

    file = {
      field,
      name: value.name,
      type: value.type === "" ? null : value.type,
      bytes: [...new Uint8Array(await value.arrayBuffer())],
    };
  }

  return { kind: "form", fields, file };
};

/**
 * A real server behind a transport under test: it answers each request as
 * the page scripted it, a 200 with no body by default, and records what
 * arrived, with its full URL from its `Host` header. `/echo/*` is the
 * control API and every other path is recorded. It assumes no browser: a
 * client that sends no preflight and no `Origin` is answered the same.
 */
export const createEchoServer = () => {
  const answers: EchoAnswer[] = [];
  const received: RecordedRequest[] = [];

  const reply = (
    response: ServerResponse,
    status: number,
    body: object | null,
  ) => {
    response.writeHead(status, {
      ...CORS_HEADERS,
      "content-type": "application/json",
    });
    response.end(body === null ? undefined : JSON.stringify(body));
  };

  const control = async (
    request: IncomingMessage,
    response: ServerResponse,
    route: string,
  ) => {
    if (route === "POST /echo/reset") {
      // iOS loses the connection when the answer overtakes the body.
      await readBody(request);
      answers.splice(0);
      received.splice(0);
      reply(response, 204, null);

      return;
    }

    if (route === "POST /echo/answer") {
      const body = await readBody(request);

      if (body === null) {
        reply(response, 413, null);

        return;
      }

      answers.push(readJson(body, echoAnswer));
      reply(response, 204, null);

      return;
    }

    if (route === "GET /echo/received") {
      reply(response, 200, received);

      return;
    }

    reply(response, 404, null);
  };

  const record = async (
    request: IncomingMessage,
    response: ServerResponse,
    url: URL,
  ) => {
    const bytes = await readBody(request);

    if (bytes === null) {
      reply(response, 413, null);

      return;
    }

    received.push({
      method: request.method ?? "",
      url: url.href,
      headers: getHeaders(request.headers),
      body: await getBody(request.headers["content-type"], bytes),
    });

    const answer = answers.shift() ?? DEFAULT_ANSWER;

    if (answer.kind === "drop") {
      request.socket.destroy();

      return;
    }

    // The response stays open until the client gives up on it.
    if (answer.kind === "hold") {
      return;
    }

    response.writeHead(answer.status, {
      ...CORS_HEADERS,
      "access-control-expose-headers": Object.keys(answer.headers).join(", "),
      ...answer.headers,
    });
    response.end(answer.body);
  };

  return createServer(async (request, response) => {
    const url = new URL(
      request.url ?? "/",
      `http://${request.headers.host ?? "localhost"}`,
    );

    try {
      if (request.method === "OPTIONS") {
        response.writeHead(204, {
          ...CORS_HEADERS,
          "access-control-allow-headers":
            request.headers["access-control-request-headers"] ?? "*",
        });
        response.end();

        return;
      }

      if (url.pathname.startsWith("/echo/")) {
        await control(request, response, `${request.method} ${url.pathname}`);

        return;
      }

      await record(request, response, url);
    } catch (error) {
      console.error(error);

      if (!response.headersSent) {
        reply(response, 400, null);
      }
    }
  });
};
