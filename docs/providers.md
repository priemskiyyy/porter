---
description: "Cloudflare R2, Images and Stream, and any provider that hands out a signed URL, through the adapters Porter already has."
---

# Other providers

Most storage services let your backend hand the client a signed URL or a one-time upload endpoint. Those need no adapter of their own: `s3`, `http` and `tus` carry them, and the rule for modes stays the same. List `create` only when the provider itself refuses an existing file; otherwise list `upsert`, which promises nothing about what was there.

## Cloudflare R2

R2 speaks the S3 API, so the [S3 adapter](adapters/s3.md) covers single uploads and multipart ones. Your backend presigns against `https://<account-id>.r2.cloudflarestorage.com` with the AWS SDK, exactly as for S3, with the client's `requestChecksumCalculation` set to `WHEN_REQUIRED` so no checksum of an empty body is signed into the URL. According to Cloudflare's documentation, R2 answers `If-None-Match: *` with 412 to a `PutObject` when the object exists, so a single upload's `create` is enforced by R2 itself. A conditional `CompleteMultipartUpload` appears only in R2's 2023-08-11 release notes, and a refused one marks the upload aborted, so the adapter's later abort gets a 404: check your bucket before you list `create` for multipart uploads. R2 allows one write per second to the same key and answers 429 beyond it, and it presigns `PUT` only, not POST policy forms.

```ts
import { s3 } from "@priemskiyyy/porter-s3";
import { xhrTransport } from "@priemskiyyy/porter-xhr";

// Your backend signs each request against R2 and adds If-None-Match: * for a create.
export const r2 = s3({
  transport: xhrTransport(),
  modes: ["create", "upsert"],
  sign: (intent, { signal }) => api.uploads.presign(intent, { signal }),
});
```

## Cloudflare Images

A direct creator upload is one form POST: your backend asks `POST /accounts/{account_id}/images/v2/direct_upload` for an `uploadURL`, and the client posts the file to it in the form field `file`. That is the [HTTP adapter](adapters/http.md) with a `form` request. Cloudflare's documentation does not say what an existing custom ID does, so the storage lists `upsert` only.

```ts
import { http } from "@priemskiyyy/porter-http";
import { xhrTransport } from "@priemskiyyy/porter-xhr";

// Your backend answers { request: { kind: "form", method: "POST", url: uploadURL, headers: {}, fields: {}, file: { field: "file", name } } }.
export const images = http({
  transport: xhrTransport(),
  modes: ["upsert"],
  prepare: (intent, { signal }) => api.uploads.sign(intent, { signal }),
});
```

## Cloudflare Stream

Stream takes resumable uploads over tus. Point the [tus adapter](adapters/tus.md)'s `endpoint` at your own backend: it forwards the creation request to `/accounts/{account_id}/stream?direct_user=true` with `Tus-Resumable`, `Upload-Length` and `Upload-Metadata`, and answers with Stream's `Location`, where the client then sends the bytes. Stream names every video itself, so the key only labels the upload in Porter, and `upsert` is the honest mode.

```ts
import { tus } from "@priemskiyyy/porter-tus";
import * as tusClient from "tus-js-client";

export const videos = tus({
  sdk: tusClient,
  endpoint: "/api/stream-uploads",
  modes: ["upsert"],
});
```

## Anything else

A provider that signs a PUT or a form POST fits `http`; one that speaks S3 fits `s3`; one that speaks tus fits `tus`. Before listing `create`, find the header or parameter that makes the provider refuse an existing file, such as `If-None-Match: *`, `x-upsert: false` or `ifGenerationMatch=0`, and check that it is refused by the provider and not by a lookup your backend makes first. A service that names every file itself, or one whose documentation leaves an overwrite open, gets `upsert`. If none of the three fits, [writing an adapter](writing-an-adapter.md) covers the contract and the conformance suite.
