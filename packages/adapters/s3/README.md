# @priemskiyyy/porter-s3

Uploads to AWS S3, Cloudflare R2, MinIO and other S3-compatible stores through your own backend, which signs every request, so credentials never reach the client and no AWS SDK ships to it. A file below the multipart threshold goes up in one presigned PUT or POST policy form. A larger one goes up in parts, and a retry picks up after the last part S3 acknowledged. Porter reports the effect as it happens: nothing exists at the key while parts upload, the effect turns `unknown` once `CompleteMultipartUpload` is under way, and `committed` when it succeeds.

## Installation

```sh
pnpm add @priemskiyyy/porter @priemskiyyy/porter-s3 @priemskiyyy/porter-xhr
```

In an Expo app, use `expoTransport()` from `@priemskiyyy/porter-expo` in place of the XHR transport.

## Create a storage

```ts
import { Porter, source } from "@priemskiyyy/porter";
import { s3 } from "@priemskiyyy/porter-s3";
import { xhrTransport } from "@priemskiyyy/porter-xhr";

const porter = new Porter({
  storages: {
    videos: s3({
      transport: xhrTransport(),
      modes: ["create", "upsert"],
      sign: (intent, { signal }) => api.uploads.presign(intent, { signal }),
      multipart: {
        create: (intent, { signal }) =>
          api.uploads.multipart.create(intent, { signal }),
        signPart: (part, { signal }) =>
          api.uploads.multipart.signPart(part, { signal }),
        complete: (receipt, { signal }) =>
          api.uploads.multipart.complete(receipt, { signal }),
        abort: (upload) => api.uploads.multipart.abort(upload),
      },
    }),
  },
});

const transfer = porter
  .storage("videos")
  .file("intro.mp4")
  .write(source.blob(picked), { mode: "create" });
```

The storage has only a write. Spread the operations your backend answers, such as a `HeadObject` behind `stat`, into `operations`:

```ts
import type { OperationContext } from "@priemskiyyy/porter";
import { s3 } from "@priemskiyyy/porter-s3";
import { xhrTransport } from "@priemskiyyy/porter-xhr";

const base = s3({
  transport: xhrTransport(),
  modes: ["create"],
  sign: (intent, { signal }) => api.uploads.presign(intent, { signal }),
});

const videos = {
  ...base,
  operations: {
    ...base.operations,
    stat: (key: string, { signal }: OperationContext) =>
      api.files.head(key, { signal }),
  },
};
```

### The backend

A sketch with the AWS SDK for JavaScript v3, on your server. Parse the client's JSON at this boundary, authorize the key, and answer the shapes the callbacks expect.

```ts
import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  PutObjectCommand,
  S3Client,
  UploadPartCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { FileMetadata } from "@priemskiyyy/porter";
import type {
  S3MultipartReceipt,
  S3MultipartUpload,
  S3PartIntent,
  S3UploadIntent,
  S3UploadPlan,
} from "@priemskiyyy/porter-s3";

// Without WHEN_REQUIRED, the SDK signs a checksum of an empty body into every
// presigned URL, and S3 checks it against the bytes the client uploads.
const client = new S3Client({
  region: "eu-central-1",
  requestChecksumCalculation: "WHEN_REQUIRED",
});
const Bucket = "uploads";

// S3 takes custom metadata as one header for each entry.
const getMetadataHeaders = (custom: Record<string, string>) =>
  Object.fromEntries(
    Object.entries(custom).map(([name, value]) => [
      `x-amz-meta-${name.toLowerCase()}`,
      value,
    ]),
  );

// sign: a presigned PUT; If-None-Match: * makes S3 refuse an existing key.
const presign = async ({
  key,
  mode,
  contentType,
  custom,
}: S3UploadIntent): Promise<S3UploadPlan> => {
  const metadataHeaders = getMetadataHeaders(custom);

  const url = await getSignedUrl(
    client,
    new PutObjectCommand({
      Bucket,
      Key: key,
      ContentType: contentType ?? undefined,
      IfNoneMatch: mode === "create" ? "*" : undefined,
      Metadata: custom,
    }),
    {
      expiresIn: 300,
      // Signed as headers, so the client has to send them as they are.
      unhoistableHeaders: new Set(Object.keys(metadataHeaders)),
    },
  );

  const headers =
    mode === "create"
      ? { ...metadataHeaders, "If-None-Match": "*" }
      : metadataHeaders;

  return { request: { kind: "raw", method: "PUT", url, headers } };
};

// multipart.create: the metadata belongs to the upload, not to its parts.
const create = async ({ key, contentType, custom }: S3UploadIntent) => {
  const { UploadId } = await client.send(
    new CreateMultipartUploadCommand({
      Bucket,
      Key: key,
      ContentType: contentType ?? undefined,
      Metadata: custom,
    }),
  );

  if (UploadId === undefined) {
    throw new Error("S3 answered no upload id.");
  }

  return { uploadId: UploadId };
};

// multipart.signPart
const signPart = async ({
  intent,
  uploadId,
  partNumber,
}: S3PartIntent): Promise<S3UploadPlan> => {
  const url = await getSignedUrl(
    client,
    new UploadPartCommand({
      Bucket,
      Key: intent.key,
      UploadId: uploadId,
      PartNumber: partNumber,
    }),
    { expiresIn: 300 },
  );

  return { request: { kind: "raw", method: "PUT", url, headers: {} } };
};

// multipart.complete: the object exists only once this succeeds.
const complete = async ({
  intent,
  uploadId,
  parts,
}: S3MultipartReceipt): Promise<FileMetadata> => {
  await client.send(
    new CompleteMultipartUploadCommand({
      Bucket,
      Key: intent.key,
      UploadId: uploadId,
      IfNoneMatch: intent.mode === "create" ? "*" : undefined,
      MultipartUpload: {
        Parts: parts.map(({ partNumber, etag }) => ({
          PartNumber: partNumber,
          ETag: etag,
        })),
      },
    }),
  );

  return {
    size: intent.size,
    contentType: intent.contentType,
    modified: null,
    custom: intent.custom,
  };
};

// multipart.abort
const abort = async ({ intent, uploadId }: S3MultipartUpload) => {
  await client.send(
    new AbortMultipartUploadCommand({
      Bucket,
      Key: intent.key,
      UploadId: uploadId,
    }),
  );
};
```

Throw, or answer an error status your client turns into a `PorterError`, when the backend refuses: `ALREADY_EXISTS` for a failed `If-None-Match`, `UNAUTHORIZED` for a key the user may not write. An upload whose abort never arrived keeps its parts, so add a lifecycle rule with `AbortIncompleteMultipartUpload` to the bucket.

Custom metadata travels as `x-amz-meta-*` headers, whose names S3 answers in lower case, so `Album` comes back as `album`. A name has to be an HTTP token and a value printable US-ASCII, as S3 documents for user metadata: encode anything else on your server before you sign it, and decode it where you answer `stat`.

### CORS

A browser reads a response header only when the bucket's CORS rules expose it, and multipart needs every part's `ETag`. Allow the headers your plans sign as well:

```json
[
  {
    "AllowedOrigins": ["https://app.example"],
    "AllowedMethods": ["PUT", "POST"],
    "AllowedHeaders": ["content-type", "if-none-match", "x-amz-meta-*"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3000
  }
]
```

Without `ExposeHeaders: ["ETag"]` a part fails with `PROVIDER` and a message that names the missing rule. Without `x-amz-meta-*` a single upload with custom metadata fails its preflight, as `NETWORK`.

## Options

| Option                | Type                                             | Default                   | Meaning                                                                                                                                      |
| --------------------- | ------------------------------------------------ | ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `transport`           | `HttpTransport<TSource>`                         | required                  | Sends each request; the storage accepts the source kinds it sends                                                                            |
| `modes`               | `WriteMode[]`                                    | required                  | The modes your backend enforces; list `create` only if it signs `If-None-Match: *` or another condition that makes S3 refuse an existing key |
| `sign`                | `(intent, { signal }) => Promise<{ request }>`   | required                  | A presigned PUT or POST policy form for one single-request attempt                                                                           |
| `complete`            | `(receipt, { signal }) => Promise<FileMetadata>` | none                      | Confirms a single-request upload with your backend; the write then completes as `application`                                                |
| `multipart.threshold` | `number`                                         | 100 MiB                   | Bytes from which a source of known size goes up in parts                                                                                     |
| `multipart.partSize`  | `number`                                         | 8 MiB                     | Bytes per part, from 5 MiB to 5 GiB, else `INVALID_CONFIGURATION` is thrown; grown for a file that would need more than 10,000 parts         |
| `multipart.create`    | `(intent, { signal }) => Promise<{ uploadId }>`  | required with `multipart` | `CreateMultipartUpload`, once per transfer                                                                                                   |
| `multipart.signPart`  | `(part, { signal }) => Promise<{ request }>`     | required with `multipart` | A presigned `UploadPart` for `{ intent, uploadId, partNumber, size }`                                                                        |
| `multipart.complete`  | `(receipt, { signal }) => Promise<FileMetadata>` | required with `multipart` | `CompleteMultipartUpload` with `{ intent, uploadId, parts }`, the parts in order                                                             |
| `multipart.abort`     | `(upload) => Promise<void>`                      | required with `multipart` | `AbortMultipartUpload`, after a transfer that created an upload ended without completing it                                                  |

## Capabilities

| Capability | Support                                                                                                        |
| ---------- | -------------------------------------------------------------------------------------------------------------- |
| Sources    | The transport's: `bytes` and `blob` with `xhrTransport()`, `uri` and `bytes` with `expoTransport()`            |
| Modes      | What your backend enforces: `create` with `If-None-Match: *`, `upsert`                                         |
| Operations | `write`; add `stat`, `read`, `remove` or `access` from your backend                                            |
| Progress   | Yes, from the transport; across parts, the acknowledged parts plus the part in flight, against the file's size |
| Multipart  | Parts sent one after another; a retry keeps the `UploadId` and never sends an acknowledged part again          |
| Platforms  | Wherever the transport runs: browsers and React Native with XHR, Expo with its upload task                     |

## How a failure is mapped

| What happened                                                                                                                 | Code                    | Effect                                                        | Retried                               |
| ----------------------------------------------------------------------------------------------------------------------------- | ----------------------- | ------------------------------------------------------------- | ------------------------------------- |
| 401, 403                                                                                                                      | `UNAUTHORIZED`          | `none`                                                        | No                                    |
| 404                                                                                                                           | `NOT_FOUND`             | `none`                                                        | No                                    |
| 408                                                                                                                           | `UNAVAILABLE`           | `none`                                                        | Yes                                   |
| 409 (`ConditionalRequestConflict`: a conflicting operation, such as a concurrent delete, which S3 says a PutObject may retry) | `UNAVAILABLE`           | `none`                                                        | Yes                                   |
| 412 (`If-None-Match` failed)                                                                                                  | `ALREADY_EXISTS`        | `none`                                                        | No                                    |
| 413                                                                                                                           | `SIZE_LIMIT`            | `none`                                                        | No                                    |
| 400 whose body has `<Code>RequestTimeout</Code>`                                                                              | `UNAVAILABLE`           | `none`                                                        | Yes                                   |
| 400 whose body has `<Code>EntityTooLarge</Code>` or `EntityTooSmall`                                                          | `SIZE_LIMIT`            | `none`                                                        | No                                    |
| 415                                                                                                                           | `CONTENT_TYPE_REJECTED` | `none`                                                        | No                                    |
| 429, with `Retry-After` in seconds or as a date                                                                               | `RATE_LIMITED`          | `none`                                                        | Yes, after `Retry-After`              |
| 503 and every other 5xx to a single upload                                                                                    | `UNAVAILABLE`           | `unknown`: the answer does not say whether S3 kept the object | Only an `upsert`                      |
| 503 and every other 5xx to a part                                                                                             | `UNAVAILABLE`           | `none`: nothing exists before completion                      | Yes, from that part                   |
| 501 (`NotImplemented`: a header S3 does not implement)                                                                        | `PROVIDER`              | `none`                                                        | No                                    |
| Any other 4xx, and any other status to a part                                                                                 | `PROVIDER`              | `none`                                                        | No                                    |
| Any other status to a single upload, such as a 202 or a 301                                                                   | `PROVIDER`              | `unknown`: it does not say what S3 kept                       | No                                    |
| No answer to a single-request upload                                                                                          | `NETWORK`               | `unknown`                                                     | Only an `upsert`                      |
| No answer to a part                                                                                                           | `NETWORK`               | `none`: nothing exists before completion                      | Yes, from that part                   |
| A part without an `ETag` header                                                                                               | `PROVIDER`              | `none`                                                        | No                                    |
| `multipart.complete` rejects                                                                                                  | its code                | `unknown`                                                     | Only an `upsert`, by completing again |

A message names only the status. S3's response body is read only for the `<Code>` of a 400, because S3 reports a timeout, an oversized object and an undersized part as a 400 with those codes (according to AWS's error list), and never reaches the message.

## What Porter does not normalize

- **Conditional writes.** Porter never checks for an existing object itself. `create` holds only as far as your backend signs `If-None-Match: *` on the PUT and sends it with `CompleteMultipartUpload`, and only on a store that honors it.
- **Aborting.** `multipart.abort` runs after the transfer ended, so it has no signal, and a rejection is reported as a `cleanup-failed` diagnostic. Aborting never removes an object a completed upload already created, and it is not a rollback. AWS documents that a part still in flight when an upload is aborted may succeed, so freeing every part can take more than one abort; the adapter aborts once, and the lifecycle rule above stays the safety net after a cancel.
- **Resends.** A browser may send a request again on its own after a dropped connection, and React Native's OkHttp client does when the host has a second address (see `@priemskiyyy/porter-xhr`). A `create` whose first copy S3 stored can then be refused 412 for its own resend and end `ALREADY_EXISTS` with effect `none`.
- **Completion.** A multipart write completes as `application`: Porter hears that the upload was completed from your backend, never from S3.
- **Errors inside a 200.** AWS documents that `CompleteMultipartUpload` can answer 200 and carry an `<Error>` in the body. This adapter never sees that response, because your backend calls S3, so `multipart.complete` must throw for it, as the AWS SDK for JavaScript v3 does with its `throw200ExceptionsMiddleware`. A `complete` that resolves on such an answer reports a write S3 refused. After a 409 to `CompleteMultipartUpload`, AWS says to initiate another upload and send every part again, which a retry of `multipart.complete` alone does not do.
- **Parts.** Parts are sent one at a time and never in parallel. An unknown-size source, such as a URI without a size, always goes up in one request.
- **Cloudflare R2.** R2 presigns `PUT`, not POST policy forms, so answer `{ kind: "raw", method: "PUT" }` from `sign`. According to Cloudflare's documentation, R2 allows one write per second to the same key and answers 429 beyond it. R2 expects every part but the last to be the same size, which is how this adapter cuts them. Its CORS policy must expose `ETag` as well. List `create` only once you saw your bucket answer 412 to `If-None-Match: *`.
- **MinIO and other stores.** Any store that speaks the S3 multipart protocol and answers the statuses above works; check its conditional-write support before listing `create`.

## Tests

Ran: the unit tests in `src/s3.test.ts` against an in-process transport that records every request with its byte range and answers scripted statuses and headers, covering status mapping, effects, retries, resuming, cancellation, abort on dispose and progress; the shared conformance suite from `@priemskiyyy/porter/testing`, once with single-request uploads and once with multipart; the typecheck-only contracts in `src/s3.contracts.ts`. The repository's integration suite runs it in Chromium against versitygw. The backend sketch and the CORS rules above ran by hand in Chromium 159 against versitygw 1.8.0: a create, a refused second create, an upsert and a multipart upload, and the custom metadata of each came back from `HeadObject`.

Not run: no request reached AWS S3, R2 or MinIO, and no device test ran. The multipart protocol, CORS and conditional writes are taken from the providers' documentation.

## License

MIT
