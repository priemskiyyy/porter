import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateBucketCommand,
  CreateMultipartUploadCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutBucketCorsCommand,
  PutObjectCommand,
  S3Client,
  S3ServiceException,
  UploadPartCommand,
} from "@aws-sdk/client-s3";
import type { HeadObjectCommandOutput } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import { json } from "porter-integration/backend/createApiServer";
import type { Route } from "porter-integration/backend/createApiServer";
import {
  objectKey,
  readJson,
  s3Confirmation,
  s3MultipartAbort,
  s3MultipartEnd,
  s3MultipartStart,
  s3Part,
  s3Upload,
} from "porter-integration/backend/requests";
import { BUCKET, SERVERS } from "porter-integration/shared/endpoints";

/** The root credentials `compose.yaml` starts versitygw with. */
const CREDENTIALS = {
  accessKeyId: "porter-integration",
  secretAccessKey: "porter-integration-secret",
};

/** Seconds a presigned request stays valid. */
const PRESIGN_LIFETIME = 300;

const toMetadata = (head: HeadObjectCommandOutput) => ({
  size: head.ContentLength ?? null,
  contentType: head.ContentType ?? null,
  modified:
    head.LastModified === undefined
      ? null
      : { at: head.LastModified.getTime() },
  custom: head.Metadata ?? {},
});

// A create is signed with If-None-Match, so S3 itself refuses an existing key.
const getConditionalHeaders = (
  mode: "create" | "upsert",
): Record<string, string> => {
  if (mode === "create") {
    return { "If-None-Match": "*" };
  }

  return {};
};

/**
 * The S3 half of the backend, over versitygw: it presigns single and part
 * uploads with the AWS SDK, runs the multipart calls itself, and reads back
 * what the bucket holds.
 */
export const createS3Routes = () => {
  // By default the SDK presigns a CRC32 of the empty body into every PUT URL.
  const client = new S3Client({
    endpoint: SERVERS.s3,
    region: "us-east-1",
    forcePathStyle: true,
    credentials: CREDENTIALS,
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });

  const head = (key: string) =>
    client.send(new HeadObjectCommand({ Bucket: BUCKET, Key: key }));

  // The bucket's own CORS rules let the page send and read the ETag, as on AWS.
  const setup = async () => {
    try {
      await client.send(new CreateBucketCommand({ Bucket: BUCKET }));
    } catch (error) {
      if (
        !(error instanceof S3ServiceException) ||
        error.name !== "BucketAlreadyOwnedByYou"
      ) {
        throw error;
      }
    }

    await client.send(
      new PutBucketCorsCommand({
        Bucket: BUCKET,
        CORSConfiguration: {
          CORSRules: [
            {
              AllowedOrigins: ["*"],
              AllowedMethods: ["GET", "HEAD", "PUT", "POST"],
              AllowedHeaders: ["*"],
              ExposeHeaders: ["ETag"],
            },
          ],
        },
      }),
    );
  };

  const routes: Record<string, Route> = {
    "POST /s3/sign": async ({ body }) => {
      const { key, mode } = readJson(body, s3Upload);
      const headers = getConditionalHeaders(mode);

      const url = await getSignedUrl(
        client,
        new PutObjectCommand({
          Bucket: BUCKET,
          Key: key,
          IfNoneMatch: headers["If-None-Match"],
        }),
        { expiresIn: PRESIGN_LIFETIME },
      );

      return json(200, {
        request: { kind: "raw", method: "PUT", url, headers },
      });
    },
    "POST /s3/multipart/create": async ({ body }) => {
      const { key, contentType } = readJson(body, s3MultipartStart);

      const { UploadId } = await client.send(
        new CreateMultipartUploadCommand({
          Bucket: BUCKET,
          Key: key,
          ContentType: contentType ?? undefined,
        }),
      );

      return json(200, { uploadId: UploadId });
    },
    "POST /s3/multipart/sign-part": async ({ body }) => {
      const { key, uploadId, partNumber } = readJson(body, s3Part);

      const url = await getSignedUrl(
        client,
        new UploadPartCommand({
          Bucket: BUCKET,
          Key: key,
          UploadId: uploadId,
          PartNumber: partNumber,
        }),
        { expiresIn: PRESIGN_LIFETIME },
      );

      return json(200, {
        request: { kind: "raw", method: "PUT", url, headers: {} },
      });
    },
    "POST /s3/multipart/complete": async ({ body }) => {
      const { key, mode, uploadId, parts } = readJson(body, s3MultipartEnd);

      await client.send(
        new CompleteMultipartUploadCommand({
          Bucket: BUCKET,
          Key: key,
          UploadId: uploadId,
          MultipartUpload: {
            Parts: parts.map(({ partNumber, etag }) => ({
              PartNumber: partNumber,
              ETag: etag,
            })),
          },
          IfNoneMatch: getConditionalHeaders(mode)["If-None-Match"],
        }),
      );

      return json(200, toMetadata(await head(key)));
    },
    "POST /s3/multipart/abort": async ({ body }) => {
      const { key, uploadId } = readJson(body, s3MultipartAbort);

      await client.send(
        new AbortMultipartUploadCommand({
          Bucket: BUCKET,
          Key: key,
          UploadId: uploadId,
        }),
      );

      return { status: 204 };
    },
    "POST /s3/complete": async ({ body }) => {
      const { key, etag } = readJson(body, s3Confirmation);
      const stored = await head(key);

      if (stored.ETag !== etag) {
        return { status: 409 };
      }

      return json(200, toMetadata(stored));
    },
    "GET /s3/stat": async ({ url }) =>
      json(
        200,
        toMetadata(await head(objectKey.parse(url.searchParams.get("key")))),
      ),
    "GET /s3/object": async ({ url }) => {
      const object = await client.send(
        new GetObjectCommand({
          Bucket: BUCKET,
          Key: objectKey.parse(url.searchParams.get("key")),
        }),
      );

      return {
        status: 200,
        headers: { etag: object.ETag ?? "" },
        body: await object.Body?.transformToByteArray(),
      };
    },
  };

  return { setup, routes };
};
