import type { IncomingMessage } from "node:http";
import { z } from "zod";

// An intent or a confirmation is a key and a few fields; anything larger is not one.
const MAX_JSON_BYTES = 65_536;

const MAX_KEY_LENGTH = 512;

const key = z
  .string()
  .min(1)
  .max(MAX_KEY_LENGTH)
  .refine((value) =>
    value
      .split("/")
      .every(
        (segment) => segment !== "" && segment !== "." && segment !== "..",
      ),
  );

/** What the app asks the server to sign: the `http` adapter's `HttpUploadIntent`. */
export const uploadIntent = z.object({
  key,
  mode: z.enum(["create", "upsert"]),
  size: z.number().int().nonnegative().nullable(),
  contentType: z.string().nullable(),
  custom: z.record(z.string(), z.string()),
});

/** What the app confirms: the key and the ETag its upload was answered with. */
export const uploadConfirmation = z.object({ key, etag: z.string() });

// Resolves null as soon as the body passes the maximum, and reads no further.
export const readRequestBody = (request: IncomingMessage, maximum: number) =>
  new Promise<Buffer | null>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;

    const handleData = (chunk: Buffer) => {
      size += chunk.length;

      if (size > maximum) {
        request.off("data", handleData);
        request.pause();
        resolve(null);

        return;
      }

      chunks.push(chunk);
    };

    request.on("data", handleData);
    request.once("end", () => {
      resolve(Buffer.concat(chunks));
    });
    request.once("close", () => {
      reject(new Error("The request closed before its body ended."));
    });
  });

export const readJsonBody = async <TOutput>(
  request: IncomingMessage,
  schema: z.ZodType<TOutput>,
) => {
  const body = await readRequestBody(request, MAX_JSON_BYTES);

  if (body === null) {
    return null;
  }

  return schema.parse(JSON.parse(body.toString("utf8")));
};
