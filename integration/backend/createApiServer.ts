import { S3ServiceException } from "@aws-sdk/client-s3";
import { createServer } from "node:http";
import type { ServerResponse } from "node:http";
import { ZodError } from "zod";

import { readBody } from "porter-integration/backend/readBody";

export type Answer = {
  status: number;
  headers?: Record<string, string> | undefined;
  body?: string | Uint8Array | undefined;
};

export type Route = (request: { url: URL; body: Buffer }) => Promise<Answer>;

// The page runs on another origin and reads a stored object's ETag.
const CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type",
  "access-control-expose-headers": "etag",
};

export const json = (status: number, value: object): Answer => ({
  status,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(value),
});

// A provider's refusal keeps its status, so the page maps it as the adapter would.
const getFailureStatus = (error: Error) => {
  if (error instanceof ZodError || error instanceof SyntaxError) {
    return 400;
  }

  if (error instanceof S3ServiceException) {
    return error.$metadata.httpStatusCode ?? 502;
  }

  return 500;
};

const send = (response: ServerResponse, { status, headers, body }: Answer) => {
  response.writeHead(status, { ...CORS_HEADERS, ...headers });
  response.end(body);
};

/** The application's backend over HTTP: every route answers JSON or bytes, and any origin may call it. */
export const createApiServer = (routes: Record<string, Route>) =>
  createServer(async (request, response) => {
    const url = new URL(request.url ?? "/", "http://localhost");

    if (request.method === "OPTIONS") {
      send(response, { status: 204 });

      return;
    }

    const route = routes[`${request.method} ${url.pathname}`];

    if (route === undefined) {
      send(response, { status: 404 });

      return;
    }

    try {
      const body = await readBody(request);

      if (body === null) {
        send(response, { status: 413, headers: { connection: "close" } });

        return;
      }

      send(response, await route({ url, body }));
    } catch (error) {
      const status = error instanceof Error ? getFailureStatus(error) : 500;

      if (status === 500) {
        console.error(error);
      }

      send(response, { status });
    }
  });
