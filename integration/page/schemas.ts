import { z } from "zod";

/** A signed raw PUT, as the backend and the example server answer one. */
export const PLAN_SCHEMA = z.object({
  request: z.object({
    kind: z.literal("raw"),
    method: z.literal("PUT"),
    url: z.url(),
    headers: z.record(z.string(), z.string()),
  }),
});

/** A stored file as the backend or the example server reports it. */
export const FILE_METADATA_SCHEMA = z.object({
  size: z.number().nullable(),
  contentType: z.string().nullable(),
  modified: z.object({ at: z.number() }).nullable(),
  custom: z.record(z.string(), z.string()),
});

/** What `POST /s3/multipart/create` answers. */
export const UPLOAD_ID_SCHEMA = z.object({ uploadId: z.string() });

/** What `POST /gcs/open` answers: the resumable session URI. */
export const SESSION_SCHEMA = z.object({ url: z.url() });

/** An answer with no body, such as a 204. */
export const EMPTY_SCHEMA = z.null();

/** What the example server's `GET /files` answers: every file it confirmed. */
export const SHARED_FILES_SCHEMA = z.array(
  z.object({
    key: z.string(),
    size: z.number(),
    contentType: z.string().nullable(),
  }),
);

const bytes = z
  .array(z.number().int().min(0).max(255))
  .transform((values) => new Uint8Array(values));

/** What the echo server's `GET /echo/received` answers: `ReceivedHttpRequest[]` with bytes as numbers. */
export const RECEIVED_SCHEMA = z.array(
  z.object({
    method: z.string(),
    url: z.string(),
    headers: z.record(z.string(), z.string()),
    body: z.discriminatedUnion("kind", [
      z.object({ kind: z.literal("raw"), bytes }),
      z.object({
        kind: z.literal("form"),
        fields: z.record(z.string(), z.string()),
        file: z.object({
          field: z.string(),
          name: z.string(),
          type: z.string().nullable(),
          bytes,
        }),
      }),
    ]),
  }),
);
