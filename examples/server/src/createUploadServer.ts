import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { z } from "zod";

import { getSignedHeaders } from "example-shared/backend/getSignedHeaders";
import type { BucketObject } from "example-shared/backend/types/BucketObject";
import { formatFileName } from "example-shared/formatting/formatFileName";
import {
  BUCKET_CAPACITY,
  MAXIMUM_FILE_SIZE,
} from "example-shared/parcel/constants/limits";
import type { SharedFile } from "example-shared/parcel/types/SharedFile";
import {
  readJsonBody,
  readRequestBody,
  uploadConfirmation,
  uploadIntent,
} from "src/requests";

type UploadServerOptions = {
  now?: (() => number) | undefined;
  /** The origin signed URLs point at. Without it, the address the server listens on, at 127.0.0.1. */
  publicOrigin?: string | undefined;
  limits?:
    | {
        fileSize?: number | undefined;
        capacity?: number | undefined;
        grants?: number | undefined;
        files?: number | undefined;
      }
    | undefined;
};

type Grant = {
  key: string;
  mode: z.infer<typeof uploadIntent>["mode"];
  contentType: string;
  size: number | null;
  expires: { at: number };
};

type StoredFile = BucketObject & { bytes: Buffer; confirmed: number | null };

const CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, PUT, OPTIONS",
  "access-control-allow-headers": "content-type, if-none-match",
  // A browser hides a cross-origin ETag unless it is exposed, and the app confirms by it.
  "access-control-expose-headers": "etag",
};

const GRANT_LIFETIME = 300_000;

// Grants outstanding at once, and so uploads that can be buffering at once.
const MAXIMUM_GRANTS = 32;

// Files held at once, empty ones included, which the byte capacity never counts.
const MAXIMUM_FILES = 500;

const FILES_PATH = "/files/";

const send = (
  response: ServerResponse,
  status: number,
  body: object | null,
) => {
  response.writeHead(status, {
    ...CORS_HEADERS,
    "content-type": "application/json",
  });
  response.end(JSON.stringify(body));
};

// The rest of the body stays unread, so the connection closes after the answer.
const sendRefused = (response: ServerResponse, status: 403 | 413) => {
  response.setHeader("connection", "close");
  send(response, status, null);
};

/**
 * Parcel's backend over real HTTP: it signs one single-use upload per
 * attempt, stores what a grant allows as a bucket would, and confirms only
 * the version it stored.
 */
export const createUploadServer = ({
  now = Date.now,
  publicOrigin,
  limits,
}: UploadServerOptions = {}) => {
  const fileSize = limits?.fileSize ?? MAXIMUM_FILE_SIZE;
  const capacity = limits?.capacity ?? BUCKET_CAPACITY;
  const maximumGrants = limits?.grants ?? MAXIMUM_GRANTS;
  const maximumFiles = limits?.files ?? MAXIMUM_FILES;
  const grants = new Map<string, Grant>();
  const files = new Map<string, StoredFile>();
  const configuredOrigin = publicOrigin && new URL(publicOrigin).origin;

  // Never the request's Host header, which a client chooses.
  const getOrigin = () => {
    if (configuredOrigin) {
      return configuredOrigin;
    }

    const address = server.address();

    if (address === null || typeof address === "string") {
      return null;
    }

    return `http://127.0.0.1:${address.port}`;
  };

  const sweepGrants = () => {
    const at = now();

    // Every grant lives as long, so the expired ones are the oldest.
    for (const [token, grant] of grants) {
      if (grant.expires.at > at) {
        break;
      }

      grants.delete(token);
    }
  };

  const issueGrant = (intent: z.infer<typeof uploadIntent>) => {
    const token = randomUUID();

    grants.set(token, {
      key: intent.key,
      mode: intent.mode,
      contentType: getSignedHeaders(intent)["Content-Type"],
      size: intent.size,
      expires: { at: now() + GRANT_LIFETIME },
    });

    return token;
  };

  // The first upload that presents a grant spends it, whatever it is answered.
  const takeGrant = (token: string | null) => {
    if (token === null) {
      return null;
    }

    const grant = grants.get(token);

    grants.delete(token);

    if (grant === undefined || grant.expires.at <= now()) {
      return null;
    }

    return grant;
  };

  const answerSign = (
    intent: z.infer<typeof uploadIntent>,
    response: ServerResponse,
  ) => {
    const origin = getOrigin();

    if (origin === null) {
      send(response, 503, null);

      return;
    }

    if (intent.size !== null && intent.size > fileSize) {
      send(response, 413, null);

      return;
    }

    sweepGrants();

    if (grants.size >= maximumGrants) {
      send(response, 429, null);

      return;
    }

    send(response, 200, {
      request: {
        kind: "raw",
        method: "PUT",
        url: `${origin}${FILES_PATH}${encodeURIComponent(intent.key)}?grant=${issueGrant(intent)}`,
        headers: getSignedHeaders(intent),
      },
    });
  };

  const answerUpload = async (
    request: IncomingMessage,
    response: ServerResponse,
    { key, token }: { key: string; token: string | null },
  ) => {
    const grant = takeGrant(token);
    const conditional = request.headers["if-none-match"] === "*";
    const declared = request.headers["content-length"];

    // A create was signed with If-None-Match, so a request without it differs from its signature.
    if (
      grant === null ||
      grant.key !== key ||
      (grant.mode === "create" && !conditional) ||
      request.headers["content-type"] !== grant.contentType ||
      (declared !== undefined &&
        grant.size !== null &&
        Number.parseInt(declared, 10) !== grant.size)
    ) {
      sendRefused(response, 403);

      return;
    }

    if (declared !== undefined && Number.parseInt(declared, 10) > fileSize) {
      sendRefused(response, 413);

      return;
    }

    const bytes = await readRequestBody(request, fileSize);

    if (bytes === null) {
      sendRefused(response, 413);

      return;
    }

    // A body without a length is only known once it has ended.
    if (grant.size !== null && bytes.length !== grant.size) {
      send(response, 403, null);

      return;
    }

    const existing = files.get(key);

    if (conditional && existing !== undefined) {
      send(response, 412, null);

      return;
    }

    if (existing === undefined && files.size >= maximumFiles) {
      send(response, 507, null);

      return;
    }

    const used = [...files.values()].reduce(
      (total, file) => total + file.size,
      0,
    );

    if (used - (existing?.size ?? 0) + bytes.length > capacity) {
      send(response, 507, null);

      return;
    }

    const stored: StoredFile = {
      key,
      size: bytes.length,
      contentType: request.headers["content-type"] ?? null,
      etag: randomUUID(),
      stored: now(),
      bytes,
      confirmed: null,
    };

    files.set(key, stored);
    response.setHeader("etag", `"${stored.etag}"`);
    send(response, 200, null);
  };

  const answerConfirm = (
    { key, etag }: z.infer<typeof uploadConfirmation>,
    response: ServerResponse,
  ) => {
    const file = files.get(key);

    if (file === undefined) {
      send(response, 404, null);

      return;
    }

    if (etag !== `"${file.etag}"`) {
      send(response, 409, null);

      return;
    }

    // A confirmation the app repeats keeps the file's place in the inbox.
    files.set(key, { ...file, confirmed: file.confirmed ?? now() });
    send(response, 200, {
      size: file.size,
      contentType: file.contentType,
      modified: { at: file.stored },
      custom: {},
    });
  };

  const getConfirmedFiles = () =>
    [...files.values()]
      .flatMap(({ key, size, contentType, confirmed }): SharedFile[] => {
        if (confirmed === null) {
          return [];
        }

        return [
          { key, name: formatFileName(key), size, contentType, confirmed },
        ];
      })
      .sort((first, second) => second.confirmed - first.confirmed);

  const server = createServer(async (request, response) => {
    try {
      const { pathname, searchParams } = new URL(
        request.url ?? "/",
        "http://localhost",
      );

      if (request.method === "OPTIONS") {
        response.writeHead(204, CORS_HEADERS);
        response.end();

        return;
      }

      if (request.method === "GET" && pathname === "/files") {
        send(response, 200, getConfirmedFiles());

        return;
      }

      if (request.method === "PUT" && pathname.startsWith(FILES_PATH)) {
        await answerUpload(request, response, {
          key: decodeURIComponent(pathname.slice(FILES_PATH.length)),
          token: searchParams.get("grant"),
        });

        return;
      }

      if (request.method === "POST" && pathname === "/uploads/sign") {
        const intent = await readJsonBody(request, uploadIntent);

        if (intent === null) {
          sendRefused(response, 413);

          return;
        }

        answerSign(intent, response);

        return;
      }

      if (request.method === "POST" && pathname === "/uploads/confirm") {
        const confirmation = await readJsonBody(request, uploadConfirmation);

        if (confirmation === null) {
          sendRefused(response, 413);

          return;
        }

        answerConfirm(confirmation, response);

        return;
      }

      send(response, 404, null);
    } catch {
      send(response, 400, null);
    }
  });

  const dispose = () =>
    new Promise<void>((resolve, reject) => {
      if (!server.listening) {
        resolve();

        return;
      }

      server.close((error) => {
        if (error) {
          reject(error);

          return;
        }

        resolve();
      });
      server.closeAllConnections();
    });

  return { server, dispose };
};
