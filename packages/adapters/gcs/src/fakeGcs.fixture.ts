import { PorterError } from "@priemskiyyy/porter";
import type {
  HttpContext,
  HttpResponse,
  HttpTransport,
} from "@priemskiyyy/porter";

import type { GcsUploadIntent } from "src/types/GcsUploadIntent";

/**
 * How the fake bucket mishandles one request, by its place among every
 * request sent (from 1): answered with `response` instead, keeping nothing;
 * keeping at most `bytes` of a chunk and answering truthfully; keeping at
 * most `bytes` and then dropping the connection; refusing to send it, as a
 * transport does for what the platform cannot encode; or holding the request
 * until its signal aborts.
 */
export type FakeFault =
  | { kind: "answer"; response: HttpResponse }
  | { kind: "keep"; bytes: number }
  | { kind: "drop"; bytes: number }
  | { kind: "unsupported" }
  | { kind: "hold" };

type FakeSession = {
  intent: GcsUploadIntent;
  data: Uint8Array;
  persisted: number;
  complete: boolean;
  /** The status every later request is answered with, once the session is gone. */
  gone: number | null;
};

type Sent = {
  url: string;
  headers: Record<string, string>;
  range: HttpContext<"bytes">["range"];
};

const KIB_256 = 262_144;

const answer = (
  status: number,
  headers: Record<string, string> = {},
  body = "",
): HttpResponse => ({ status, headers, body });

const getIncompleteAnswer = ({ persisted }: FakeSession) => {
  if (persisted === 0) {
    return answer(308);
  }

  return answer(308, { range: `bytes=0-${persisted - 1}` });
};

const getObjectAnswer = ({ intent, data }: FakeSession) =>
  answer(
    200,
    { "content-type": "application/json; charset=UTF-8" },
    JSON.stringify({
      kind: "storage#object",
      name: intent.key,
      bucket: "bucket",
      size: data.length.toString(),
      contentType: intent.contentType,
      metadata: intent.custom,
    }),
  );

// The bytes a request carries by its Content-Range, or the whole object for
// the single-request upload, which names none.
const getChunk = (contentRange: string | undefined, length: number) => {
  if (contentRange === undefined) {
    return { first: 0, last: length - 1, total: length };
  }

  const [, first, last, total] =
    /^bytes (\d+)-(\d+)\/(\d+)$/.exec(contentRange) ?? [];

  if (first === undefined || last === undefined || total === undefined) {
    return null;
  }

  return {
    first: Number.parseInt(first, 10),
    last: Number.parseInt(last, 10),
    total: Number.parseInt(total, 10),
  };
};

// A Cloud Storage bucket's JSON API resumable upload endpoint, in process,
// modelled on Google's documentation as read on 2026-09-29:
// https://docs.cloud.google.com/storage/docs/resumable-uploads,
// https://docs.cloud.google.com/storage/docs/performing-resumable-uploads,
// https://docs.cloud.google.com/storage/docs/json_api/v1/objects/insert and
// https://docs.cloud.google.com/storage/docs/request-preconditions.
// - `open` stands for the backend's initiation POST: it answers a session
//   URI, and opens a `create` intent with ifGenerationMatch=0.
// - A PUT with `Content-Range: bytes */<total>` and no body asks for the
//   status: 308 with `Range: bytes=0-<last>`, or with no Range while nothing
//   is persisted, or 200 with the object resource once complete. For an
//   object of no bytes it is also the request that creates it, as Google's
//   Python and Go clients send it.
// - A PUT with `Content-Range: bytes <first>-<last>/<total>` sends a chunk,
//   which must be a multiple of 256 KiB unless it is the last, and bytes at an
//   offset already persisted are ignored. A PUT with no Content-Range is the
//   single-request upload of the whole object.
// - The request that persists the last byte creates the object and is
//   answered 200 with it, or 412 when ifGenerationMatch=0 finds a live one.
// - A session that is gone answers 404 or 410 to every request.
// The transport honors an aborted signal before sending, as XHR does, and
// reports progress halfway through each body and at its end.
export const createFakeGcs = (
  faults: Partial<Record<number, FakeFault>> = {},
) => {
  const sessions = new Map<string, FakeSession>();
  const objects = new Map<string, Uint8Array>();
  const opened: GcsUploadIntent[] = [];
  const sent: Sent[] = [];

  const open = async (intent: GcsUploadIntent) => {
    opened.push(intent);

    const url = `https://storage.googleapis.com/upload/storage/v1/b/bucket/o?uploadType=resumable&upload_id=${opened.length}`;

    sessions.set(url, {
      intent,
      data: new Uint8Array(intent.size),
      persisted: 0,
      complete: false,
      gone: null,
    });

    return { url };
  };

  const expire = (url: string, status: 404 | 410) => {
    const session = sessions.get(url);

    if (session !== undefined) {
      session.gone = status;
    }
  };

  const finish = (session: FakeSession) => {
    const { key, mode } = session.intent;

    if (mode === "create" && objects.has(key)) {
      session.gone = 412;

      return answer(412);
    }

    objects.set(key, session.data.slice());
    session.complete = true;

    return getObjectAnswer(session);
  };

  const receive = (
    session: FakeSession,
    headers: Record<string, string>,
    body: Uint8Array,
    fault: FakeFault | undefined,
  ) => {
    const total = session.data.length;
    const contentRange = headers["Content-Range"];

    if (session.complete) {
      return getObjectAnswer(session);
    }

    if (contentRange === `bytes */${total}` && body.length === 0) {
      // Google's clients finalize an empty object with this very request.
      if (total === 0) {
        return finish(session);
      }

      return getIncompleteAnswer(session);
    }

    const chunk = getChunk(contentRange, body.length);

    if (
      chunk === null ||
      chunk.total !== total ||
      chunk.last - chunk.first + 1 !== body.length ||
      chunk.first > session.persisted ||
      (chunk.last + 1 < total && body.length % KIB_256 !== 0)
    ) {
      return answer(400);
    }

    const kept = Math.min(
      fault?.kind === "keep" || fault?.kind === "drop"
        ? fault.bytes
        : body.length,
      body.length,
    );

    const end = Math.max(session.persisted, chunk.first + kept);

    session.data.set(
      body.subarray(session.persisted - chunk.first, end - chunk.first),
      session.persisted,
    );
    session.persisted = end;

    const result =
      session.persisted === total
        ? finish(session)
        : getIncompleteAnswer(session);

    if (fault?.kind === "drop") {
      return "NETWORK";
    }

    return result;
  };

  const transport: HttpTransport<"bytes" | "uri"> = {
    sources: ["bytes", "uri"],
    send: async (request, context) => {
      const { source, range, signal, progress } = context;

      if (signal.aborted) {
        throw new PorterError({ code: "CANCELLED" });
      }

      if (source.kind !== "bytes") {
        throw new Error("The fake bucket reads bytes sources only.");
      }

      sent.push({ url: request.url, headers: request.headers, range });

      const fault = faults[sent.length];

      if (fault?.kind === "unsupported") {
        throw new PorterError({ code: "UNSUPPORTED" });
      }

      const body =
        range === null
          ? source.bytes
          : source.bytes.subarray(range.offset, range.offset + range.length);

      progress(Math.floor(body.length / 2), body.length);

      if (fault?.kind === "hold") {
        return new Promise<HttpResponse>((_, reject) => {
          signal.addEventListener("abort", () => {
            reject(new PorterError({ code: "CANCELLED" }));
          });
        });
      }

      progress(body.length, body.length);

      if (fault?.kind === "answer") {
        return fault.response;
      }

      const session = sessions.get(request.url);

      if (session === undefined) {
        return answer(404);
      }

      if (session.gone !== null) {
        return answer(session.gone);
      }

      const received = receive(session, request.headers, body, fault);

      if (received === "NETWORK") {
        throw new PorterError({ code: "NETWORK" });
      }

      return received;
    },
  };

  return {
    transport,
    open,
    expire,
    objects,
    opened,
    sent,
    calls: () => opened.length + sent.length,
  };
};
