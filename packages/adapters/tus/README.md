# @priemskiyyy/porter-tus

Resumable uploads for Porter to any tus server, over the tus-js-client your app already has. Porter owns the retries: tus-js-client's own are turned off, and each Porter retry resumes the same upload from the offset the server reports instead of sending the file again. The storage is write only, because tus has no read, stat or remove.

## Installation

```sh
pnpm add @priemskiyyy/porter @priemskiyyy/porter-tus tus-js-client
```

tus-js-client is an optional peer from 4.0 up to 5. Porter never imports it: you pass the module in.

## Create a storage

```ts
import { Porter, source } from "@priemskiyyy/porter";
import { tus } from "@priemskiyyy/porter-tus";
import * as tusClient from "tus-js-client";

const porter = new Porter({
  storages: {
    videos: tus({
      sdk: tusClient,
      endpoint: "https://tus.example/files/",
      modes: ["upsert"],
      headers: () => ({ authorization: `Bearer ${session.token}` }),
    }),
  },
});

const transfer = porter
  .storage("videos")
  .file("intro.mp4")
  .write(source.blob(picked), { mode: "upsert" });
```

Supabase's resumable endpoint refuses an existing object when `x-upsert` is `false`, so both modes can be declared. Its documentation asks for chunks of exactly 6 MiB and for the bucket and object in the metadata:

```ts
import { tus } from "@priemskiyyy/porter-tus";
import * as tusClient from "tus-js-client";

const photos = tus({
  sdk: tusClient,
  endpoint: `https://${projectId}.supabase.co/storage/v1/upload/resumable`,
  modes: ["create", "upsert"],
  chunkSize: 6 * 1024 * 1024,
  headers: ({ mode }) => ({
    authorization: `Bearer ${session.access_token}`,
    "x-upsert": mode === "upsert" ? "true" : "false",
  }),
  metadata: ({ key, metadata }) => ({
    bucketName: "photos",
    objectName: key,
    contentType: metadata.contentType ?? "application/octet-stream",
  }),
});
```

## Options

| Option      | Type                                  | Default                       | Meaning                                                                                               |
| ----------- | ------------------------------------- | ----------------------------- | ----------------------------------------------------------------------------------------------------- |
| `sdk`       | `TusLike`                             | required                      | The tus-js-client module, or any object with its `Upload` class. `storage.native` keeps its type.     |
| `endpoint`  | `string`                              | required                      | The server's creation URL.                                                                            |
| `modes`     | `Array<"create" \| "upsert">`         | required                      | What your server enforces. List `create` only if it refuses to replace an existing file.              |
| `headers`   | `(request) => Record<string, string>` | none                          | Headers for every request of an attempt. Runs once per attempt, so a token can be fresh.              |
| `metadata`  | `(request) => Record<string, string>` | `{ filename, filetype, key }` | The upload's tus metadata. `filename` is the key's last segment; `filetype` is left out when unknown. |
| `chunkSize` | `number`                              | the whole file in one request | Bytes per PATCH request. Anything but a positive integer throws `INVALID_CONFIGURATION`.              |

`request` is the validated write: its `key`, `mode`, `source` and `metadata` (the effective `contentType` and `custom`). A metadata key must be printable ASCII without a space or a comma, which delimit the `Upload-Metadata` header; tus-js-client does not check them, so the write fails `UNSUPPORTED` before any request instead of sending a corrupt header.

## Capabilities

| Capability | Support                                                                                                                                                 |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sources    | `blob`; `bytes`, sent as a Blob of the effective content type; `uri`, passed as React Native's `{ uri, name, type }` file                               |
| Modes      | Those you declare in `modes`                                                                                                                            |
| Operations | `write`                                                                                                                                                 |
| Progress   | Yes, from tus-js-client's `onProgress`                                                                                                                  |
| Platforms  | Browsers (`blob`, `bytes`) and React Native (`blob`, `uri`). tus-js-client's Node build reads Buffers and streams, not Blobs, so Node is not supported. |

While earlier chunks upload, the effect stays `none`: a tus server stores the file only once the upload completes. It becomes `unknown` just before the request that can complete the upload is sent, which is the last chunk's PATCH, since the server may hold every byte before the browser reports that they left, and `committed` when tus-js-client reports success. An empty file is `unknown` from its creation request, which completes it, whether or not the write stated its size.

The cost is in `create` mode without a `chunkSize`: the whole file is that one PATCH, so a connection lost anywhere in its body ends `failed` with effect `unknown` instead of resuming. Set a `chunkSize` to keep every chunk but the last resumable, or use `upsert`, which resumes from the server's offset whatever the effect.

## How a failure is mapped

| What happened                                         | Code                | Effect afterwards |
| ----------------------------------------------------- | ------------------- | ----------------- |
| 401, 403                                              | `UNAUTHORIZED`      | `none`            |
| 404, 410: the upload expired or the endpoint is wrong | `NOT_FOUND`         | `none`            |
| 408                                                   | `UNAVAILABLE`       | `none`            |
| 409 to the creation request                           | `ALREADY_EXISTS`    | `none`            |
| 409 to a PATCH: the offset was stale, or a resend     | `UNAVAILABLE`       | unchanged         |
| 413                                                   | `SIZE_LIMIT`        | `none`            |
| 423: another request holds the upload                 | `UNAVAILABLE`       | unchanged         |
| 429                                                   | `RATE_LIMITED`      | `none`            |
| 412 (tus version), 460 (checksum) and every other 4xx | `PROVIDER`          | `none`            |
| 5xx                                                   | `UNAVAILABLE`       | unchanged         |
| No response                                           | `NETWORK`           | unchanged         |
| A metadata key outside the grammar above              | `UNSUPPORTED`       | `none`            |
| The SDK could not open the file, before any request   | `SOURCE_UNREADABLE` | unchanged         |
| The signal aborted                                    | `CANCELLED`         | unchanged         |

A server that answers a chunk with success and an offset that did not move is sent it once per attempt, and the attempt fails `UNAVAILABLE`: tus-js-client 4.3.1 by itself would send that chunk for ever. `NETWORK`, `RATE_LIMITED` and `UNAVAILABLE` are retried by Porter, and each retry passes the remembered upload URL so tus-js-client asks the server for its offset and continues from there. Cancelling calls `upload.abort(false)`: the partial upload stays on the server, since cancelling is not a rollback. tus-js-client 4.3.1 clears its own abort flag once the source has opened, so an abort that came before that would be lost; the adapter refuses every request once the signal has aborted, which matters most for a React Native `uri`, whose file is read whole first. The error keeps tus-js-client's `DetailedError` as `cause`; its message, which quotes the URL and the server's body, stays out of Porter's.

## What Porter does not normalize

- When a resuming attempt's HEAD is answered with anything but a 2xx or a 423, tus-js-client 4.3.1 creates a new upload in the same attempt, because it has the endpoint. An expired upload, or a server error on that HEAD, therefore restarts from byte zero, and so does a 401, a 403 or a 429 (according to its source; a 404 and a 500 were run), leaving the earlier upload behind on the server.
- Chromium and Firefox resend a request whose answer was lost, and WebKit does not (run against a server that dropped the connection). A resent PATCH reaches a server that is already past its offset and gets a 409, which is why a 409 to a PATCH is not read as a refusal.
- tus-js-client reports a file that fails to read in the middle of an upload as a request without a response, so it arrives as `NETWORK`; according to its source, so does a file whose size changed after the upload began, and Porter retries it like any other `NETWORK`.
- In React Native, tus-js-client fetches a `uri` source whole as a Blob through `XMLHttpRequest` (according to its source, and run under an emulated React Native), so a large file takes process memory before the first byte leaves, though not JavaScript heap. React Native's `Blob` cannot be built from bytes, so `bytes` sources are for browsers only.
- Progress counts bytes handed to the network, which can exceed what the server accepted. After a lost connection the next attempt resumes at the server's offset, so it can start below where the last one stopped.
- Across origins, resuming needs the server to send `Access-Control-Expose-Headers: Location, Upload-Offset, Upload-Length`. Without `Location`, a created upload fails `PROVIDER` with effect `none`; without `Upload-Offset` in a PATCH answer it fails `PROVIDER` with the effect unchanged. Porter does not retry `PROVIDER`.
- tus-js-client follows the `Location` the server answers to the creation request, whatever its origin, and sends your `headers`, an authorization included, to it. Porter does not check the origin, because a hosted service may legitimately answer with another one; only point `endpoint` at a server you trust.
- Custom metadata travels only through your `metadata` function, and the result reports no `custom` metadata, since a tus server does not answer what it kept.
- `Retry-After` is not read; a 429 waits Porter's own backoff.
- Fingerprints are not stored: the session remembers the upload URL, and it lives as long as the transfer.

## Tests

The unit tests run Porter against an in-process fake modelled on tus-js-client 4.3.1's upload lifecycle: creation, resumption from the server's offset, chunked progress, the `onBeforeRequest` hook, an abort that the SDK clears once its source opens, a browser's resend answered 409, scripted failures and aborts. The shared conformance suite runs its write-only checks, and `tus.contracts.ts` typechecks the adapter against the installed tus-js-client 4.3.1 types. The repository's integration suite runs the adapter against tusd in Chromium. No test ran against Supabase's endpoint or on a React Native device.

## License

MIT
