import { z } from "zod";

const key = z.string().min(1).max(1_024);
const mode = z.enum(["create", "upsert"]);

/** A single-request S3 upload to presign: `POST /s3/sign`. */
export const s3Upload = z.object({
  key,
  mode,
  contentType: z.string().nullable(),
});

/** A multipart upload to create: `POST /s3/multipart/create`. */
export const s3MultipartStart = z.object({
  key,
  contentType: z.string().nullable(),
});

/** One part to presign: `POST /s3/multipart/sign-part`. */
export const s3Part = z.object({
  key,
  uploadId: z.string().min(1),
  partNumber: z.number().int().min(1).max(10_000),
});

/** A multipart upload to complete: `POST /s3/multipart/complete`. */
export const s3MultipartEnd = z.object({
  key,
  mode,
  uploadId: z.string().min(1),
  parts: z.array(
    z.object({ partNumber: z.number().int().min(1), etag: z.string() }),
  ),
});

/** A multipart upload to abort: `POST /s3/multipart/abort`. */
export const s3MultipartAbort = z.object({ key, uploadId: z.string().min(1) });

/** A single-request upload to confirm by its ETag: `POST /s3/complete`. */
export const s3Confirmation = z.object({ key, etag: z.string() });

/** A resumable Cloud Storage upload to open: `POST /gcs/open`. */
export const gcsUpload = z.object({
  key,
  mode,
  size: z.number().int().nonnegative(),
  contentType: z.string().nullable(),
  custom: z.record(z.string(), z.string()),
});

/** What tusd sends its HTTP hook, as far as the backend reads it. */
export const tusHook = z.object({
  Type: z.string(),
  Event: z.object({
    Upload: z.object({
      ID: z.string().min(1),
      Size: z.number().int().nonnegative(),
      MetaData: z.record(z.string(), z.string()),
    }),
  }),
});

/** How the echo server answers its next request: `FakeHttpAnswer` from `@priemskiyyy/porter/testing`. */
export const echoAnswer = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("respond"),
    status: z.number().int().min(200).max(599),
    headers: z.record(z.string(), z.string()),
    body: z.string(),
  }),
  z.object({ kind: z.literal("drop") }),
  z.object({ kind: z.literal("hold") }),
]);

/** The `key` query parameter of a read. */
export const objectKey = key;

/** What fake-gcs-server answers for an object's metadata, as far as the backend reads it. */
export const gcsObject = z.object({
  size: z.string().regex(/^\d+$/),
  contentType: z.string().optional(),
  updated: z.string(),
  metadata: z.record(z.string(), z.string()).optional(),
});

export const readJson = <TOutput>(body: Buffer, schema: z.ZodType<TOutput>) =>
  schema.parse(JSON.parse(body.toString("utf8")));

/** What the device runner reports to `POST /device/report`: an array of reports, each any JSON value. */
export const deviceReport = z.array(z.json());
