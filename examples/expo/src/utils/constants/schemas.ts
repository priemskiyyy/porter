import { z } from "zod";

/** What `POST /uploads/sign` answers: one signed raw PUT to the bucket. */
export const UPLOAD_PLAN_SCHEMA = z.object({
  request: z.object({
    kind: z.literal("raw"),
    method: z.literal("PUT"),
    url: z.url(),
    headers: z.record(z.string(), z.string()),
  }),
});

/** What `POST /uploads/confirm` answers: the file as Parcel confirmed it. */
export const FILE_METADATA_SCHEMA = z.object({
  size: z.number(),
  contentType: z.string().nullable(),
  modified: z.object({ at: z.number() }),
  custom: z.record(z.string(), z.string()),
});

/** What `GET /files` answers: every file Parcel confirmed. */
export const SHARED_FILES_SCHEMA = z.array(
  z.object({
    key: z.string(),
    name: z.string(),
    size: z.number(),
    contentType: z.string().nullable(),
    confirmed: z.number(),
  }),
);
