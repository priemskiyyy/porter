# Changelog

## @priemskiyyy/porter-supabase 0.1.1 - 2026-12-30

- A login that has ended no longer makes every file look `missing`. Supabase answers "Bucket not found" to its stat and its read, and the adapter took that for a missing file. Both fail with `NOT_FOUND` now, as they do in a bucket that does not exist.
- A key that Supabase refuses, such as `東京.txt` or `Report #3.pdf`, fails with `UNSUPPORTED` and says why. It used to be `PROVIDER`. The README lists the characters that Supabase takes.
- `access()` signs a key that holds a `?`. It used to fail with `UNSUPPORTED`.
- The adapter ran against Supabase's own Storage server for the first time.

## @priemskiyyy/porter-react-native-blob-util 0.1.1 - 2026-12-30

- It takes version 1 of `react-native-blob-util` too, which needs React Native 0.84 or newer with the New Architecture. Version 1 sends an upload once on Android, where version 0.25 sends a failed one a second time, so `create` over `blobUtilTransport` works there with it.
- Both the storage and the transport ran on a phone for the first time: an iPhone 12 Pro and a Galaxy A14, with version 1.2.0.

## @priemskiyyy/porter-firebase 0.1.1 - 2026-12-30

- It takes version 13 of `firebase` too. With version 12 nothing changes.

## @priemskiyyy/porter-firebase-react-native 0.1.1 - 2026-12-30

- It takes version 27 of `@react-native-firebase/storage` too. That one asks for more of the application: Android from API 24, Kotlin 2.4.0 or newer, and Firebase from the Swift Package Manager on iOS. With version 26 nothing changes.

## @priemskiyyy/porter-expo 0.1.1 - 2026-12-30

- It takes the `expo-file-system` of Expo SDK 58 too, from 58.0.15. That SDK writes and reads in a promise, and Porter waits for it. On Expo SDK 57 nothing changes.

## @priemskiyyy/porter 0.1.0 - 2026-12-28

- First release. `new Porter({ storages, limits, retry, clock })` over named storages, and `porter.storage(name).scope(...segments).file(name)` for a typed file reference whose methods, sources and modes follow its adapter.
- `write(source, { mode, metadata, validation, signal, timeout })` returns a `Transfer` at once and starts on a later turn. Its state is `queued`, `running`, `retrying`, `succeeded`, `failed` or `cancelled`, and every snapshot carries the attempt, the progress and the effect: `none`, `unknown` or `committed`. `transfer.result` settles once and never rejects.
- Retries only for `NETWORK`, `RATE_LIMITED` and `UNAVAILABLE`, with full-jitter backoff or the provider's `Retry-After`; a `Retry-After` longer than `retry.delay.maximum` ends the transfer instead of parking it. An unknown effect is replayed only by an `upsert`. A session's `run` resolving is the commit; a confirmation it hands back runs as the finalizing stage and is retried alone, so no file is sent twice.
- A queue with a concurrency limit and a bound on what waits, where a write a free slot takes never counts as waiting, a `timeout` that covers the queue and every retry, and `cancel()` that ends the transfer at once without claiming a rollback, while work in flight keeps its slot until it settles.
- `stat()`, `bytes()`, `text()`, `remove()` and `access()` answer `found`, `missing` or `failed` and never reject. A read always names its maximum.
- `source.blob`, `source.bytes` and `source.uri`, with content-type and size validation before anything is sent; a source that cannot say its size is held to the limit by the bytes the adapter reports.
- Passive diagnostics: a frozen snapshot of the storages, the transfers and the queue, and an event stream that carries no key, URL, header, provider message or byte.
- `createMockStorage` and `createTestClock` under `./mock`, and the conformance suites under `./testing`: `testStorageAdapter`, which every storage runs, and `testHttpTransport`, which every transport runs, with no test runner of their own. A transport whose platform resends a request after its connection dropped fails, naming the resend.
- Only misconfiguration throws, as a `PorterError` with `INVALID_CONFIGURATION` or `INVALID_KEY`. Every operation answers with a result or a transfer state.
- An attempt that ended as it began is never run; a later attempt's refusal never clears the `unknown` an earlier one left; progress never goes back; a read that returns more than its maximum fails `SIZE_LIMIT` whatever the adapter answered; and a size limit is held by progress reports only for a source that cannot state its size. The transfer list keeps the transfers that ended last, in the order they were written. `testStorageAdapter` also checks an empty file, a key inside a scope and a write cancelled in every state it tells once it began to transfer, and reports the checks that do not apply as `skipped`.
- A mode or a source kind the adapter did not declare fails `UNSUPPORTED` before its session is created, for a caller the types missed. Operations answer `failed` when an adapter breaks its types, and an error from a second copy of the core keeps its code and Retry-After.
- Key segments refuse control characters and unpaired surrogates, and `INVALID_KEY` never repeats the segment. `HttpContext` carries the Porter's `clock`, and the diagnostics snapshot drops a transfer the history trims. The delay options take at most 2,147,483,647 milliseconds.
- The conformance suite fails an adapter that reports no stage, progress or effect, since its cancel check could not run. `createTestClock().advance` throws `INVALID_CONFIGURATION` for a negative or non-finite duration.
- A write gives its slot back in the same turn that tells how it ended, so a listener that writes again is no longer refused with `QUEUE_FULL`. A transfer that ended drops its source also when it had a confirmation.
- Progress keeps a known total, never reports more sent than the total, and nothing that arrives after the commit changes it. A state keeps its identity until something changes, and a transfer that the application's clock ends stays ended.
- The diagnostics snapshot shows the end of a transfer that one of its subscribers cancels in the turn it was written. It kept the old status until something else changed.
- A grant that arrives after its `access` ended is released, a read that Porter refused for its size is reported to the diagnostics, and a text longer than a string can be answers `failed`.
- The clock can be a class, and an adapter can call each method of `context.clock` without its object. `context.clock` is therefore another object than the one passed in. `createTestClock` never goes back, and `testHttpTransport` judges the progress it saw after the send, so a transport that swallows an error of `progress` no longer passes.
- Ships two [Intent](https://tanstack.com/intent) skills for coding agents: `porter-transfers` and `write-adapter`.

## @priemskiyyy/porter-react 0.1.0 - 2026-12-28

- First release. `PorterProvider`, `usePorter`, `useTransfer`, `useTransfers` and `useDiagnostics`, typed from one `Register` augmentation.
- The provider owns no lifetime: it never disposes the Porter. The hooks only observe, and read a stable snapshot on the server.
- Requires `@priemskiyyy/porter` 0.1 and React 19.2.
- `useDiagnostics` reads an empty snapshot on the server and while hydrating, so a server render never carries another request's transfers and hydration matches.

## @priemskiyyy/porter-vue 0.1.0 - 2026-12-28

- First release. `PorterProvider` and the `usePorter`, `useTransfer`, `useTransfers` and `useDiagnostics` composables, observing from mount, typed from `Register`.
- Requires `@priemskiyyy/porter` 0.1 and Vue 3.5.
- `useDiagnostics` starts from an empty snapshot, so a server render and the hydrating pass hold nothing of the server's Porter.
- The composables read once more after they subscribed, so a change between setup and mount is no longer missed.

## @priemskiyyy/porter-solid 0.1.0 - 2026-12-28

- First release. `PorterProvider` and the `usePorter`, `useTransfer`, `useTransfers` and `useDiagnostics` primitives as tear-free accessors, typed from `Register`.
- Requires `@priemskiyyy/porter` 0.1 and Solid 1.9.
- `useDiagnostics` starts from an empty snapshot. A primitive re-reads once after it subscribes, so an effect that ran earlier in the same flush can no longer leave it stale.

## @priemskiyyy/porter-svelte 0.1.0 - 2026-12-28

- First release. `PorterProvider` and the `usePorter`, `useTransfer`, `useTransfers` and `useDiagnostics` utilities, read through `current`, typed from `Register`.
- Requires `@priemskiyyy/porter` 0.1 and Svelte 5.29.
- `useDiagnostics` starts from an empty snapshot. The README states that the utilities are called during component initialization.

## @priemskiyyy/porter-devtools 0.1.0 - 2026-12-28

- First release. `PorterDevtools`, an in-page inspector in a shadow root that reads only `porter.diagnostics`: the transfers, the storages and what each can do, the queue, and a timeline of events.
- Wrappers for React, Vue and Solid, and a Svelte attachment, each reading the Porter from its binding's provider.
- The React wrapper keeps the panel across parent re-renders, the Solid wrapper mounts in an element on `document.body` so it attaches under hydration, the Vue wrapper accepts `initial-is-open`, and the Svelte attachment keeps the timeline when the Porter changes.
- A bulk queue costs one snapshot read per burst, and the panel draws the newest 100 transfers and events. The resize drag ends on `pointercancel`.
- Accessibility: separator range and value text, a labelled timeline region, a launcher name that counts unseen errors, announced "Copied", focus after "Clear filters", and a forced-colors rule. Contrast fixes in the light theme.
- An out-of-range clock time, an unknown event type or a render failure no longer throws into the host. `mount` on an element without an open shadow root throws `INVALID_CONFIGURATION`, and nothing is stored before the user acts.
- Ships `THIRD-PARTY-NOTICES.md` with the solid-js licence.
- The launcher counts every error until somebody looked, also when the timeline dropped its event, and the search matches the time a row shows.

## @priemskiyyy/porter-http 0.1.0 - 2026-12-28

- First release. `http({ transport, modes, prepare, complete, response })`: your backend signs a raw or multipart request for every attempt, a transport sends it, and `complete` confirms the file before the write succeeds.
- A refusal, including `507`, resets the effect to `none`; any other server error may have kept the file, so a `create` is not replayed.
- The effect is `none` for a request the transport never sent and for any 4xx, and stays `unknown` for a status neither accepted nor refused. A 408 is retried.
- `Retry-After` dates must end in GMT, so a zone-less date is no longer read in the device's time zone.
- `complete` is retried only when it throws a `PorterError` with `NETWORK`, `RATE_LIMITED` or `UNAVAILABLE`, and the README says how to map a plain error.

## @priemskiyyy/porter-xhr 0.1.0 - 2026-12-28

- First release. `xhrTransport()`: bytes and Blobs, whole or one byte range, as a raw body or a multipart form, with upload progress, in browsers, and raw bodies in React Native. A form in React Native is refused with `UNSUPPORTED` before any request, since React Native's `FormData` sends a file part built in JavaScript empty.
- A request the platform cannot make, such as a header value above U+00FF, is refused `UNSUPPORTED` before anything is sent.
- A `load` with status 0 (Firefox after repeated resets) is `NETWORK`, and a null header string (React Native) reads as no headers. A raw body with no content type is sent as `application/octet-stream` on React Native.
- The method-override headers are refused only for CONNECT, TRACE and TRACK. `XMLHttpRequestLike.getAllResponseHeaders` is typed `string | null`.
- A request that could not be made is refused before it was sent, with the effect `none`.

## @priemskiyyy/porter-s3 0.1.0 - 2026-12-28

- First release. `s3({ transport, modes, sign, multipart, complete })` for S3, R2, MinIO and other S3-compatible stores through presigned requests: one PUT or POST policy form below the threshold, parts above it, and a retry that picks up after the last part S3 acknowledged.
- The effect is `none` for a request the transport never sent and for any 4xx. A 408 and S3's 409 `ConditionalRequestConflict` are retried.
- A 400 is read by its `<Code>` (`RequestTimeout` is retried; `EntityTooLarge` and `EntityTooSmall` are `SIZE_LIMIT`), and a 501 is `PROVIDER` with effect `none`. `Retry-After` dates must end in GMT.
- A multipart upload that a listener cancels as its last stage is told is not completed, and its parts are freed. It was reported as `cancelled` with the effect `none` while your backend was still asked to complete it.

## @priemskiyyy/porter-gcs 0.1.0 - 2026-12-28

- First release. `gcs({ transport, modes, open, complete, chunkSize })` for resumable uploads to Google Cloud Storage: your backend opens the session and hands the client only its URI, the file goes up in chunks of a multiple of 256 KiB, and every retry asks the bucket for its offset and sends only the rest.
- The effect is `none` for a request the transport never sent and for any 4xx. An answer of 404 or 410 to a chunk fails `NOT_FOUND` without a retry.
- An empty object is finalized with `Content-Range: bytes */0`, and three consecutive 308s that each keep under half of their chunk fail `UNAVAILABLE`. `Retry-After` dates must end in GMT.
- A refused status query says that nothing was kept, unless an earlier attempt may have stored the file.

## @priemskiyyy/porter-supabase 0.1.0 - 2026-12-28

- First release. `supabase({ sdk, bucket, access })` over supabase-js storage: `create` and `upsert` enforced by Supabase, stats, reads, removals and signed URLs.
- Keys with `#`, `?` or `%` are percent-encoded in every URL, a `remove` that a delete policy refused fails `UNAUTHORIZED` instead of answering `missing`, and an upload the client cannot encode fails `PROVIDER` with no effect.
- `access()` signs a URL for the key it was asked for (`& + = , ; : @ $` are sent raw), and fails `UNSUPPORTED` for a key with `?` or `#`. `read` bypasses the browser HTTP cache, so it sees an overwrite.
- Custom metadata on a `bytes` write is sent as UTF-8 through an `x-metadata` header the adapter builds. A `blob` write on React Native fails `UNSUPPORTED` before any request. `remove` fails with the follow-up lookup's error unless it says the object is missing, and an `InvalidJWT` answer maps to `UNAUTHORIZED`.
- Requires supabase-js 2.95 or later, the first release whose `download` takes a signal.
- A missing file reads as `missing` with supabase-js 2.95 to 2.98 too.

## @priemskiyyy/porter-firebase 0.1.0 - 2026-12-28

- First release. `firebase({ sdk, storage })` over the `firebase/storage` functions: resumable uploads with progress, stats, reads, removals and download URLs. Upsert only, because the client SDK always overwrites.
- A refusal reports the effect `none` only while no byte was sent, since a final chunk the server stored can be followed by a refused metadata lookup. `read` treats a 416 as an empty file.
- A Blob from another realm fails `UNSUPPORTED` instead of uploading the text "undefined". `storage/no-download-url` maps to `UNSUPPORTED`, and `auth/network-request-failed` to `NETWORK`.
- A refusal of a file of at most 256 KiB that comes 2 seconds or more after the start leaves the effect `unknown`: the SDK may have sent the file before, and it was stored.

## @priemskiyyy/porter-firebase-react-native 0.1.0 - 2026-12-28

- First release. `firebaseReactNative({ sdk, storage })` over React Native Firebase: a file URI uploaded natively by `putFile`, never loaded into JavaScript, with stats, removals and download URLs.
- An empty object on iOS reports size 0, and an Android `content://` URI reaches native unchanged. A key the SDK would read as a URL fails `UNSUPPORTED` before any call, and a cancel the SDK dropped is sent again until the native task registers.

## @priemskiyyy/porter-amplify 0.1.0 - 2026-12-28

- First release. `amplify({ sdk, bucket, prefix, access })` over the aws-amplify/storage functions: uploads with progress, `create` enforced by S3 with `If-None-Match`, stats, reads and signed URLs. No remove, because Amplify's remove deletes a whole folder when the key is also a prefix.
- A multipart upload is `unknown` until its first part is under way, since `@aws-amplify/storage` 6.17.0 loses a cancel that comes earlier and completes the upload. `RequestTimeout` is retried, `ExpiredToken` and `InvalidToken` are `UNAUTHORIZED`, and a 409 conflict is retried.
- Requires aws-amplify 6.14 or later, the first release whose errors carry the HTTP status. A multipart upload's `unknown` effect starts when the last byte has left, not when every part is acknowledged, so a `create` whose part fails late is not retried.
- Custom metadata that cannot be an HTTP header fails `UNSUPPORTED` with effect `none` before any request. `NetworkError` maps to `NETWORK`, SDK validation errors leave the effect `none`, `NotImplemented` maps to `UNSUPPORTED`, and `EntityTooLarge` to `SIZE_LIMIT`. The per-write resumable-cache token comes from the Porter clock.
- A multipart upload whose runtime reports no progress is `unknown` when it fails, and so is one whose error names no refusal S3 gives.

## @priemskiyyy/porter-tus 0.1.0 - 2026-12-28

- First release. `tus({ sdk, endpoint, modes, metadata, headers, chunkSize })` over tus-js-client, whose own retries are turned off: every Porter retry resumes the same upload from the server's offset.
- A 408 is retried. A `NOT_FOUND` is not, so the session no longer resets its upload URL for a retry Porter never makes.
- A cancel before the source opens sends no request: tus-js-client clears its own abort once the source is open, so the adapter refuses every request after the signal aborted.
- A 409 to a PATCH is no longer a refusal, since a browser resends a request whose answer was lost and the server answers the copy 409. The effect stays what it was.
- The effect turns `unknown` just before the request that can complete the upload is sent, including the creation of an empty file whose size was not stated. A `create` without `chunkSize` no longer resumes a connection lost mid-body.
- `chunkSize` must be a positive integer. A metadata key that is empty, non-ASCII, or has a space or comma fails `UNSUPPORTED` before any request. New type export `TusRequestLike`.
- No chunk is sent after a cancel, and none for ever when the server answers without moving its offset.

## @priemskiyyy/porter-expo 0.1.0 - 2026-12-28

- First release. `expoFileSystem({ sdk, directory })`, a storage over the app's own files, and `expoTransport({ sdk })`, which streams a file URI from disk as a raw or multipart upload. A form's file part carries the name your backend signed, and a missing file URI is refused before anything is sent. Uploads run in a foreground session, because iOS resends a request in a background session once its connection closes unanswered.
- A staging failure, such as a full disk, removes what it staged and fails `PROVIDER` without a request.
- `expoFileSystem` refuses a `directory` that could leave the documents folder with `INVALID_CONFIGURATION`, and its folder refusal names no key.
- `expoTransport` clamps a form's progress to the staged file's size, refuses a range the file cannot fill, a URI the SDK cannot make a file of, and a form name a part header cannot carry, all before any upload, and draws its staging names from the transport context's clock.
- A file that Android cut short while it was copied is neither stored nor uploaded, and an empty copy of a file that is not empty is refused.
- `random` is called on the Porter's clock, so a clock written as a class works.

## @priemskiyyy/porter-react-native-blob-util 0.1.0 - 2026-12-28

- First release. `blobUtilFileSystem({ sdk, directory })` and `blobUtilTransport({ sdk })` over react-native-blob-util, the counterpart of the Expo adapter for bare React Native apps.
- A picked, percent-encoded file URI is decoded, `access` encodes the URI it returns, and a failed cleanup never replaces a response.
- A raw upload whose path iOS would read back changed, or that is not an absolute path, is copied to a plain name first, so it never goes out as an empty body. A range or copy that comes out missing or short, a URL that is not http or https, and a form name a part header cannot carry are refused before any request. `directory` is validated, and staging names come from the transport context's clock.
- A file that cannot be read is refused instead of sent as an empty one, and so is an asset that was copied to nothing. A form reports its progress in bytes of the file, and an answer whose headers the SDK does not know yet is taken.
- `random` is called on the Porter's clock, so a clock written as a class works.

## @priemskiyyy/porter-opfs 0.1.0 - 2026-12-28

- First release. `opfs({ sdk, directory })`, a durable browser storage over the origin private file system: every operation, with bytes or Blobs streamed chunk by chunk through `createWritable()`, so a crash or a cancel leaves the old file. Upsert only, because the file system cannot refuse an existing file atomically.
- A browser without `createWritable` takes back the empty file it made at a new key and leaves the effect `none`.
- A rejection of `getDirectory()`, or no storage manager, answers `UNSUPPORTED` with the cause kept. WebKit's `InvalidStateError` from `createWritable()` is `UNAVAILABLE`. A read whose file a write replaced is retried once, and so are a `stat` and an `access` that find no file. `directory` must be one folder name.
- A write that closed is `committed`, also when its file was gone right after.

## @priemskiyyy/porter-memory 0.1.0 - 2026-12-28

- First release. `memory({ quota })`, a bounded in-memory storage with every operation and both write modes, for drafts, demos and tests.
- `access` answers `UNSUPPORTED` on a platform that cannot build a Blob from bytes, such as React Native.
- `quota.bytes` and `quota.files` must be finite numbers of zero or more, and a source larger than the whole byte quota is refused before a Blob is read.
