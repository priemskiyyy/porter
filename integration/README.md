# Integration tests

Every adapter's unit tests run against a fake that the same process wrote from the provider's documentation and SDK source, so a fake that misreads the provider lets the adapter and its test agree while both are wrong. This suite is independent evidence: the S3, Google Cloud Storage, tus and Supabase adapters and the XHR transport run in real Chromium, against real implementations of each protocol in Docker, through a small Node backend that plays the application's server.

## What runs against what

| Spec                     | Client in Chromium                                                 | Server                                                                                                  | What it asserts                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------ | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `specs/s3.spec.ts`       | `s3` with `xhrTransport`                                           | versitygw, presigned by the backend with `@aws-sdk/client-s3` and `s3-request-presigner`                | `testStorageAdapter` (10 checks, with a `stat` and `read` the backend answers); a second `create` fails `ALREADY_EXISTS` with effect `none` and the first bytes kept; an `upsert` replaces; 12 MiB in 5 MiB parts stores the same SHA-256 under a `-3` ETag, with progress within its total; a multipart `create` over a key fails `ALREADY_EXISTS`; `complete` confirms as `application` |
| `specs/gcs.spec.ts`      | `gcs` with `xhrTransport`                                          | fake-gcs-server, sessions opened by the backend over its JSON API, `ifGenerationMatch=0` for a `create` | `testStorageAdapter` (10 checks); with the 308's `Range` hidden, a chunked upload fails `UNAVAILABLE` after its first chunk and stores nothing; a `create` over an object fails `ALREADY_EXISTS` with effect `none` at the last chunk. The chunked success is skipped: see below                                                                                                          |
| `specs/tus.spec.ts`      | `tus` with tus-js-client 4.3.1's browser build                     | tusd, whose blocking `pre-finish` hook tells the backend which upload holds a key                       | `testStorageAdapter` (9 checks, `upsert` only); about 1 MiB in five PATCHes, counted from Resource Timing, leaves tusd holding the same SHA-256                                                                                                                                                                                                                                           |
| `specs/supabase.spec.ts` | `supabase` with storage-js 2.117.2                                 | Supabase's own Storage server on a Postgres of its own                                                  | `testStorageAdapter` (14 checks); metadata in any alphabet; what a login that ended, an anonymous one, a refusing policy and a missing bucket are answered; a bucket's limits; which keys are taken, and that their signed URLs open                                                                                                                                                      |
| `specs/http.spec.ts`     | `http` with `xhrTransport`                                         | `createUploadServer` from `examples/server`                                                             | sign, PUT and confirm complete as `application`; a `create` over a file fails `ALREADY_EXISTS` with effect `none`, and the first upload's ETag still confirms the stored version                                                                                                                                                                                                          |
| `specs/xhr.spec.ts`      | Chromium's own `XMLHttpRequest` through `xhrTransport({ create })` | the backend's recording echo server                                                                     | `testHttpTransport` (11 checks) for bytes and for Blobs                                                                                                                                                                                                                                                                                                                                   |

Each scenario runs in the page and hands Playwright plain data: the transfer's status, effect, attempt, completion and error code, its progress reports, and what the server holds, read back through the backend. The specs assert those values exactly.

## Pinned servers

| Service    | Image                    | Tag       | Digest                                                                    |
| ---------- | ------------------------ | --------- | ------------------------------------------------------------------------- |
| `s3`       | `versity/versitygw`      | v1.8.0    | `sha256:30292fc2eeacc67a36993b01f7a7a5e3361a19cced0e80c1d71cfa2a4b0a2499` |
| `gcs`      | `fsouza/fake-gcs-server` | 1.56.1    | `sha256:797ce226d62f947c009dc40246b30cfb456b8473d8241407f9d6f2c04e4d69ef` |
| `tus`      | `tusproject/tusd`        | v2.10.1   | `sha256:7b1c552a8b42f4b36cb01f2a3bd49f82ab078b2eefd191459e716141dd50376c` |
| `supabase` | `supabase/storage-api`   | v1.112.51 | `sha256:85841924ee6ee7cfc10f3e4b8b27ee4eae00b3bea6ec4032e54668d1781ab66d` |
| `postgres` | `postgres`               | 18.4      | `sha256:a02db8cac496f15b094798a38254f14d6e00741f709360e5e00bb6668ea31636` |

Each digest is the multi-platform index, for `linux/amd64` and `linux/arm64`. The clients are `@supabase/storage-js` 2.117.2, `@aws-sdk/client-s3` and `@aws-sdk/s3-request-presigner` 3.1141.0, tus-js-client 4.3.1, Playwright 1.63 and its Chromium.

## Run

```sh
pnpm test:integration
```

It builds the packages the page imports when their `dist` is missing, runs `docker compose up -d --wait`, runs Playwright with `integration/playwright.config.ts`, and always runs `docker compose down -v`, exiting with Playwright's status. Arguments go to Playwright, so `pnpm test:integration tus` runs one spec. Docker and Chromium (`pnpm exec playwright install chromium`) must be installed. Traces of failures land in `.artifacts/integration-results`.

Piece by piece, from the repository root:

```sh
docker compose -f integration/compose.yaml up -d --wait
pnpm --filter porter-integration backend
npx playwright test -c integration/playwright.config.ts
docker compose -f integration/compose.yaml down -v
```

Outside CI, Playwright reuses a backend or a page that is already listening. The suite is not part of `pnpm check`, which assumes no Docker. `.github/workflows/integration.yml` runs it on Ubuntu on every push to `main` and on a manual dispatch; once it has been green for a while, add a `pull_request` trigger with a `paths` filter on `packages/adapters/{s3,gcs,tus,http,xhr}/**`, `packages/core/src/**` and `integration/**`.

## The backend

`pnpm --filter porter-integration backend` builds `backend/main.ts` with Vite and starts it with Node, in or outside Playwright. It needs the containers up. The API server on 4510 listens on every IPv4 interface, because tusd calls its hook from its container through `host.docker.internal`, which on Linux is the Docker bridge. The upload server, the echo server and the device backend listen on `127.0.0.1` only, and no backend reads more than 16 MiB of one request.

| Port | Serves                                                                                                                                                                                                                     |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 4500 | The page, `vite preview` of `page/`                                                                                                                                                                                        |
| 4510 | The backend: `GET /health`; `/s3/*` presigns with the AWS SDK and runs the multipart calls; `/gcs/open` opens a resumable session; `/tus/hooks` hears tusd; `/<storage>/stat` and `/<storage>/object?key=` read a key back |
| 4511 | `createUploadServer` from `examples/server`, the http adapter's backend                                                                                                                                                    |
| 4512 | The echo server                                                                                                                                                                                                            |

The backend creates the bucket `porter` in versitygw and in fake-gcs-server when it starts, and puts the S3 bucket's CORS rules itself, as an AWS application would: any origin may `GET`, `HEAD`, `PUT` and `POST`, with any header, and read `ETag`. Its presigning client sets `requestChecksumCalculation: "WHEN_REQUIRED"`, because by default SDK 3.1141.0 presigns `x-amz-checksum-crc32` and `x-amz-sdk-checksum-algorithm` into every `PutObject` and `UploadPart` URL, a CRC32 of the empty body that no real upload matches.

### The echo server

The transport suite scripts a real server behind the transport and reads back what it received, at `http://localhost:4512`. Every answer allows any origin, closes its connection (Chromium resends a request whose reused connection dropped, and a dropped request must stay dropped), and exposes the headers it was scripted with. Nothing assumes a browser: a client that sends no `Origin` and no preflight is answered the same.

| Request                 | Answer                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /echo/reset`      | 204. Forgets every scripted answer and every recorded request. A fixture calls it first, and waits for it before anything else.                                                                                                                                                                                                                                                                                                  |
| `POST /echo/answer`     | 204. Queues the answer to the next request, a `FakeHttpAnswer` as JSON: `{ "kind": "respond", "status", "headers", "body" }`, `{ "kind": "drop" }` (the socket is destroyed once the body arrived) or `{ "kind": "hold" }` (no answer, until the client gives up). 400 for anything else.                                                                                                                                        |
| `GET /echo/received`    | 200 with every recorded request in order, as `ReceivedHttpRequest` with bytes as arrays of numbers: `{ method, url, headers, body }`, where `url` is `http://`, the `Host` header and the path, so it equals the URL the client sent to, `headers` have lowercase names, and `body` is `{ "kind": "raw", "bytes" }` or, for `multipart/form-data`, `{ "kind": "form", "fields", "file": { "field", "name", "type", "bytes" } }`. |
| `OPTIONS` on any path   | 204, the CORS preflight, allowing the requested headers. Never recorded.                                                                                                                                                                                                                                                                                                                                                         |
| Anything else, any path | Recorded, then answered with the next queued answer, or 200 with no body when none is queued.                                                                                                                                                                                                                                                                                                                                    |

`page/createEchoFixture.ts` wraps a transport around this server for one check: it resets the server before anything else, and waits for the reset in `answer`, `received` and the transport's `send` alike. The xhr suite here and the device's transport suites use it, and pass `testHttpTransport` the `url` `ECHO_UPLOAD_URL`, `http://localhost:4512/uploads/note.txt`, so every check's request reaches this server.

### The device backend

`backend/device.ts` serves what [the device checks](../device/README.md) reach and nothing that needs Docker: the echo server on 4512, and `GET /health` and the report route on 4510. `pnpm test:device` builds it and starts it with Node. The app leaves its results there for the runner to read.

| Request               | Answer                                                                                                                                                    |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /device/report` | 204. Keeps the JSON body, which must be an array of reports, each any JSON value, as the latest report, replacing any earlier one. 400 for anything else. |
| `GET /device/report`  | 200 with the latest report exactly as it was posted, or 404 while none has arrived since the backend started.                                             |

## Where the servers differ from the providers

- **fake-gcs-server exposes only `Location` to CORS.** `fakestorage/server.go` builds its CORS handler with `ExposedHeaders([]string{"Location"})`, and `-cors-headers` adds allowed request headers only, so no switch exposes more. A page never reads the `Range` of a 308, the adapter reads it as "nothing kept", as its README says it does where `Range` is hidden, and a chunked upload fails `UNAVAILABLE` after its first chunk. A file that fits in one chunk uploads, which is why the conformance suite passes. Whether Cloud Storage exposes `Range` on a session URI is not something this suite can say.
- **fake-gcs-server completes an upload when asked for its status.** A `PUT` with `Content-Range: bytes */<total>` and no body is answered 200 with the object made of the bytes received so far, where Cloud Storage answers 308 with the `Range` it kept (`uploadFileContent` in `fakestorage/upload.go` commits whenever the range is `*`). Its `Range` there is also one past the last byte. Run against a replica of that server's answers, the chunked scenario ends `failed` with `PROVIDER` and effect `unknown` on attempt 2 with the current adapter: the status query is answered 200 with an object that holds 262,144 of 1,060,000 bytes, which the adapter refuses as a commit. That scenario is skipped for these two reasons; its assertions stay as they would hold on Cloud Storage.
- **fake-gcs-server checks `ifGenerationMatch=0` when the last byte arrives,** not when the session opens: both sessions of a refused `create` open, and the 412 answers the final chunk. The adapter maps it to `ALREADY_EXISTS` and resets the effect to `none`. A 412 at initiation, which this server never sends, would reach the adapter from the backend's `open` instead.
- **versitygw does not check a presigned checksum.** A PUT presigned with the SDK's default checksum settings, carrying a CRC32 of the empty body, stored a five-byte body and answered 200. Nothing here shows what AWS does with it.
- **Supabase Storage answers no CORS by itself.** The gateway in front of a project does, so here the page reaches the server through its own origin, over `vite preview`'s proxy.
- **tusd creates a new upload for every POST,** so the tus storage lists `upsert` only, and the backend decides which upload a key names: the latest one its `pre-finish` hook heard.

## What this does not prove

Supabase's Storage server is the one its projects run, without their gateway. versitygw, fake-gcs-server and tusd are real implementations of the S3, Cloud Storage JSON and tus protocols, but they are not AWS, Google or a hosted tus service. Their CORS, preconditions, error bodies, limits and timing are their own, and nothing here touched AWS, Google Cloud, Cloudflare R2, supabase.com, Firebase or Amplify. Expo and React Native run in `pnpm test:device`, on the iOS simulator only. The example server stands in for an application's backend and keeps files in memory. Only Chromium ran: no Safari, Firefox or WebView. No failure was injected into a real server, so retries, lost answers, expired sessions and resumption after a dropped connection are proven only by the unit tests' fakes.
