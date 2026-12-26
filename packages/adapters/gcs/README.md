# @priemskiyyy/porter-gcs

Resumable uploads to Google Cloud Storage through your own backend. The backend starts each upload with the JSON API's `objects.insert` and `uploadType=resumable`, and hands the client only the session URI, which authorizes that one upload, so credentials never reach the client and no Google SDK ships to it. The file goes up in chunks, and a retry first asks the bucket how many bytes it kept and sends only the rest, where the `http` adapter would send the whole file again. Porter reports the effect as it happens: nothing exists at the key while chunks upload, the effect turns `unknown` as the last chunk leaves, and `committed` when Cloud Storage answers it with the object.

## Installation

```sh
pnpm add @priemskiyyy/porter @priemskiyyy/porter-gcs @priemskiyyy/porter-xhr
```

In an Expo app, use `expoTransport()` from `@priemskiyyy/porter-expo`, and in a bare React Native app `blobUtilTransport()` from `@priemskiyyy/porter-react-native-blob-util`, in place of the XHR transport. All three send the byte range each chunk needs.

## Create a storage

```ts
import { Porter, source } from "@priemskiyyy/porter";
import { gcs } from "@priemskiyyy/porter-gcs";
import { xhrTransport } from "@priemskiyyy/porter-xhr";

const porter = new Porter({
  storages: {
    videos: gcs({
      transport: xhrTransport(),
      modes: ["create", "upsert"],
      open: (intent, { signal }) => api.uploads.resumable(intent, { signal }),
    }),
  },
});

const transfer = porter
  .storage("videos")
  .file("intro.mp4")
  .write(source.blob(picked), { mode: "create" });
```

`open` runs once per write, and again only when a retry finds the session expired. A file URI from a React Native picker needs its size, `source.uri(asset.uri, { size: asset.size })`, because a resumable upload names its total up front.

The storage has only a write. Spread the operations your backend answers, such as an `objects.get` behind `stat`, into `operations`, as the `s3` README shows.

### The backend

A sketch for Node, on your server, with the JSON API as Google documents it and an access token from `google-auth-library`. Parse the client's JSON at this boundary, authorize the key, and answer `{ url }`.

```js
import { GoogleAuth } from "google-auth-library";

const auth = new GoogleAuth({
  scopes: "https://www.googleapis.com/auth/devstorage.read_write",
});

const bucket = "uploads";

// open: starts a resumable upload and answers its session URI.
const openResumable = async ({ key, mode, size, contentType, custom }) => {
  const query = new URLSearchParams({ uploadType: "resumable", name: key });

  // Makes Cloud Storage refuse to replace a live object, answering 412.
  if (mode === "create") {
    query.set("ifGenerationMatch", "0");
  }

  const response = await fetch(
    `https://storage.googleapis.com/upload/storage/v1/b/${bucket}/o?${query}`,
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${await auth.getAccessToken()}`,
        "content-type": "application/json; charset=UTF-8",
        "x-upload-content-length": size.toString(),
        "x-upload-content-type": contentType ?? "application/octet-stream",
        // The browser uploads cross-origin, so the session names its origin.
        origin: "https://app.example",
      },
      body: JSON.stringify({ metadata: custom }),
    },
  );

  if (!response.ok) {
    throw new Error(`Cloud Storage answered HTTP ${response.status}.`);
  }

  return { url: response.headers.get("location") };
};
```

Answer the client with an error status its `open` turns into a `PorterError` when the backend refuses: `ALREADY_EXISTS` for a 412, `UNAUTHORIZED` for a key the user may not write. Google warns that anyone holding the session URI can upload to your bucket without further authentication until it expires, so send it over HTTPS only.

## Options

| Option      | Type                                             | Default  | Meaning                                                                                                                                                                                                                 |
| ----------- | ------------------------------------------------ | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `transport` | `HttpTransport<TSource>`                         | required | Sends each request, one byte range of the source at a time; the storage accepts the source kinds it sends                                                                                                               |
| `modes`     | `WriteMode[]`                                    | required | The modes your backend enforces; list `create` only if it opens every session with `ifGenerationMatch=0`                                                                                                                |
| `open`      | `(intent, { signal }) => Promise<{ url }>`       | required | Starts a resumable upload for `{ key, mode, size, contentType, custom }` and answers its session URI; once per write, again only after the session expired                                                              |
| `complete`  | `(receipt, { signal }) => Promise<FileMetadata>` | none     | Confirms the upload with your backend by Cloud Storage's final answer, whose body is the object resource; the write then completes as `application`                                                                     |
| `chunkSize` | `number`                                         | 8 MiB    | Bytes per request, a positive multiple of 256 KiB, else `INVALID_CONFIGURATION` is thrown. Only the last chunk can leave the effect `unknown`, so smaller chunks narrow that window and larger ones send fewer requests |

## Capabilities

| Capability | Support                                                                                                                                                     |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sources    | The transport's: `bytes` and `blob` with `xhrTransport()`, `uri` and `bytes` with `expoTransport()`, `uri` with `blobUtilTransport()`; always of known size |
| Modes      | What your backend enforces: `create` with `ifGenerationMatch=0`, `upsert`                                                                                   |
| Operations | `write`; add `stat`, `read`, `remove` or `access` from your backend                                                                                         |
| Progress   | Yes, from the transport: the bytes the bucket kept plus the chunk in flight, against the file's size                                                        |
| Resuming   | Every retry asks the bucket with `Content-Range: bytes */<total>` and continues from the end of the `Range` it answers, in the same session                 |
| Platforms  | Wherever the transport runs: browsers and React Native with XHR, Expo with its upload task, bare React Native with react-native-blob-util                   |

## How a failure is mapped

| What happened                                                  | Code                     | Effect                                                       | Retried                                                                       |
| -------------------------------------------------------------- | ------------------------ | ------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| 401, 403                                                       | `UNAUTHORIZED`           | `none`                                                       | No                                                                            |
| A 200 whose object holds fewer bytes than were sent            | `PROVIDER`               | `unknown`: an object exists, but not the file                | No                                                                            |
| 404, 410 to a chunk: the session expired                       | `NOT_FOUND`              | `none`                                                       | No                                                                            |
| 404, 410 to a retry's status query, while the effect is `none` | no error                 | `none`                                                       | The attempt opens a new session and sends the file from its first byte        |
| 404, 410 to a retry's status query, after the last chunk left  | `NOT_FOUND`              | `unknown`: the last chunk may have completed the old session | No                                                                            |
| 412 (`ifGenerationMatch=0` failed)                             | `ALREADY_EXISTS`         | `none`                                                       | No                                                                            |
| 408                                                            | `UNAVAILABLE`            | `none`                                                       | Yes, from the bucket's offset                                                 |
| 429, with `Retry-After` in seconds or as a date                | `RATE_LIMITED`           | `none`                                                       | Yes, after `Retry-After`                                                      |
| 5xx, or no answer, to a chunk before the last                  | `UNAVAILABLE`, `NETWORK` | `none`: nothing exists before the last byte arrives          | Yes, from the bucket's offset                                                 |
| 5xx, or no answer, to the last chunk                           | `UNAVAILABLE`, `NETWORK` | `unknown`                                                    | Only an `upsert`, whose retry asks the bucket and finds the object or resumes |
| A 308 that kept none of the chunk just sent                    | `UNAVAILABLE`            | `none`                                                       | Yes, from the bucket's offset                                                 |
| Three 308s in a row that each kept under half of their chunk   | `UNAVAILABLE`            | `none`                                                       | Yes, from the bucket's offset                                                 |
| A `Range` header that is not `bytes=0-<last>` within the file  | `PROVIDER`               | unchanged: `none` before the last chunk, `unknown` for it    | No                                                                            |
| Any other 4xx                                                  | `PROVIDER`               | `none`                                                       | No                                                                            |
| Any other status to the last chunk, such as a 202              | `PROVIDER`               | `unknown`                                                    | No                                                                            |
| Any failure of the status query                                | as above                 | unchanged: the query sends no bytes                          | As its code and effect allow                                                  |
| A source of unknown size                                       | `UNSUPPORTED`            | `none`, before `open` runs                                   | No                                                                            |
| `complete` rejects                                             | its code                 | `committed`                                                  | Retryable codes confirm again without sending a byte                          |

A message names only the status; Google's response body never reaches it.

## What Porter does not normalize

- **When a 412 arrives.** Google's request preconditions page says a generation-match of `0` fails with `412 Precondition Failed` when a live object exists, but the resumable upload pages do not say whether that is checked when the session is opened, when the last byte arrives, or both. This adapter answers a 412 to any chunk as `ALREADY_EXISTS`; make your backend answer a 412 to its initiation request the same way.
- **The `Range` header and the origin in a browser.** A capture published in googleapis/google-cloud-dotnet#4902 shows a 308 from a session URI answered with `range: bytes=0-41943039` and an `access-control-expose-headers` list that includes `Range`, so a page can read it. The same capture shows the final 200 without `access-control-allow-origin` for a session opened with `Origin: *` or with no origin, and with it for a session opened with the page's exact origin. Your backend must therefore pass the exact page origin in the initiation request, never `*`, and one session serves one origin. A session opened for another origin lets the last chunk commit while the browser reports a network failure: a `create` then ends `unknown`, and an `upsert` retries into the same wall. Where something hides a 308's `Range`, such as a proxy, it reads as "nothing kept": a file that fits in one chunk still uploads, and a longer one fails `UNAVAILABLE` after its first chunk instead of sending that chunk forever.
- **An empty file.** It is finalized by one PUT with `Content-Range: bytes */0`, the range Google's Python and Go clients give an empty final request (in `_upload.py` of google-resumable-media-python and `resumable.go` of google-api-go-client). A retry asks with the same header, so the request that asks is the request that can complete the upload, and the effect is `unknown` before it leaves.
- **Unknown sizes.** The protocol allows an unknown total (`bytes <first>-<last>/*`), but the transport sends a byte range without saying where the source ended, so the adapter could not name the last chunk. A source without a size fails `UNSUPPORTED` before `open` runs.
- **Resends.** A browser may send a request again on its own after a dropped connection, and React Native's OkHttp client does when the host has a second address (see `@priemskiyyy/porter-xhr`). The bucket ignores bytes it already has, but a resent last chunk of a `create` may be refused with a 412 for the object its first copy created, ending `ALREADY_EXISTS` with effect `none`.
- **Cancelling a session.** The transport sends PUT and POST only, so Porter never sends the `DELETE` that cancels a session. An abandoned session expires after a week, and nothing appears in the bucket before an upload completes. Cancelling a transfer is not a rollback: cancelled during the last chunk, it reports `unknown`.
- **Metadata.** Without `complete`, the result reports what the application said: the size, the content type and the custom metadata your backend should have put into the initiation request. The object resource in the final answer is not parsed; read `receipt.response.body` in `complete` for what Cloud Storage stored.
- **Integrity.** Porter sends no `Content-MD5` or CRC32C and checks none. Compare the object's `md5Hash` or `crc32c` in `complete` if you need to.
- **Chunks.** Chunks are sent one at a time, never in parallel. Google recommends a single chunk when the client allows it; this adapter chunks so that only the last chunk risks an unknown effect. `expoTransport()` reads each chunk of a file URI into memory to stage it, so `chunkSize` bounds that memory.
- **`Retry-After`.** Google's retry strategy page names 408, 429 and 5xx as retryable but does not mention `Retry-After`; the adapter honors it when an answer carries one.

## Tests

Ran: the unit tests in `src/gcs.test.ts` against `src/fakeGcs.fixture.ts`, an in-process bucket modelled on Google's resumable upload, `objects.insert` and request preconditions pages as read on 2026-09-29. It keeps the bytes of every chunk, answers status queries with 308 and a `Range`, refuses misaligned chunks, keeps fewer bytes than it was sent or drops the connection on request, expires sessions, and enforces `ifGenerationMatch=0` when the last byte arrives. They cover chunking and exact `Content-Range` headers, resuming from the bucket's offset, the effect sequence, 412, expired sessions, progress, cancellation, confirmation retries, status mapping, the empty file, unknown sizes, coldness and the `chunkSize` guard. Each guard in the session was broken on purpose once and a test went red. Also ran: the shared conformance suite's checks that need no read, and the typecheck-only contracts in `src/gcs.contracts.ts`. The repository's integration suite runs a file that fits in one chunk against fake-gcs-server in Chromium. Its chunked scenario is skipped, because that server, according to its source, appends every body and ignores the start of `Content-Range`, so chunks, resuming and expired sessions have run only against the unit tests' fake, which is written from Google's documentation.

Not run: no request reached Google Cloud Storage, and no Expo or React Native device test ran. The protocol, its statuses and headers, CORS and preconditions are taken from Google's documentation.

## License

MIT
