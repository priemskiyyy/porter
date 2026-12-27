# @priemskiyyy/porter-amplify

AWS Amplify Storage (Gen 2) for Porter, on the web and in React Native. It writes through the `aws-amplify/storage` functions your app already configured and signed in with: a write is one `uploadData` task per attempt, with progress, and S3 itself refuses an existing object in `create` mode. Stats, reads and signed URLs go through `getProperties`, `downloadData` and `getUrl`. Porter never imports Amplify, never calls `Amplify.configure` and never signs in.

## Installation

```sh
pnpm add @priemskiyyy/porter @priemskiyyy/porter-amplify aws-amplify
```

`aws-amplify` 6 is an optional peer dependency: the adapter only types it, from 6.14.0 up to 7. The adapter reads an S3 error's status from `metadata.httpStatusCode`, which a StorageError carries from aws-amplify 6.14.0 (`@aws-amplify/storage` 6.8.0, `@aws-amplify/core` 6.11.0). Run against aws-amplify 6.9.0 and 6.13.6 with a local stub, the errors carried none: `stat` of a missing object failed `PROVIDER` instead of answering missing, and a `create` over an existing object failed `PROVIDER` instead of `ALREADY_EXISTS`. `create` also needs `preventOverwrite`, added in `@aws-amplify/storage` 6.7; an older SDK ignores the option and overwrites.

## Create a storage

```ts
import { Porter, source } from "@priemskiyyy/porter";
import { amplify } from "@priemskiyyy/porter-amplify";
import {
  downloadData,
  getProperties,
  getUrl,
  uploadData,
} from "aws-amplify/storage";

// Amplify.configure(outputs) already ran, and the user signed in.
const porter = new Porter({
  storages: {
    photos: amplify({
      sdk: { uploadData, getProperties, downloadData, getUrl },
      prefix: ({ identityId }) => `photos/${identityId}/`,
    }),
  },
});

const transfer = porter
  .storage("photos")
  .scope("albums")
  .file("cat.jpg")
  .write(source.blob(picked), {
    mode: "create",
    metadata: { custom: { owner: "ada" } },
  });
```

A key goes to Amplify as its `path`, after `prefix`. A string prefix makes a plain path. A function of the identity stays a function, which Amplify calls with the signed-in session's identity, so a Gen 2 access rule such as `photos/{entity_id}/*` holds without Porter reading the session. Passing the functions by name lets your bundler drop the rest of the module; `import * as AmplifyStorage from "aws-amplify/storage"` works too. The storage keeps them as `native`, with their real types.

## Options

| Option             | Type                 | Default          | Meaning                                                                                                                                                                                |
| ------------------ | -------------------- | ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sdk`              | `AmplifyStorageLike` | required         | `uploadData`, `getProperties`, `downloadData` and `getUrl` from `aws-amplify/storage`.                                                                                                 |
| `bucket`           | `AmplifyBucket`      | Amplify's bucket | The bucket's name in your Amplify outputs, or `{ bucketName, region }`. Passed to every call.                                                                                          |
| `prefix`           | `AmplifyPath`        | `""`             | Put before every key: a string such as `media/`, or `({ identityId }) => string`. A string that starts with a slash throws `INVALID_CONFIGURATION` at once, since Amplify refuses one. |
| `access.expiresIn` | `number`             | `900`            | Whole seconds a URL from `access()` works, up to 604,800 (seven days). Anything else throws `INVALID_CONFIGURATION` at once.                                                           |

## Capabilities

| Capability | Amplify                                                                                                                                                                                                         |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sources    | `blob`, `bytes`, handed to `uploadData` as they are. No `uri`: `uploadData` takes a Blob, bytes or a string and cannot stream a file URI.                                                                       |
| Modes      | `create` (`preventOverwrite: true`, which sends `If-None-Match: *` on the PutObject and on CompleteMultipartUpload, so S3 refuses an existing object), `upsert`.                                                |
| Operations | `write` (`uploadData`), `stat` (`getProperties`), `read` (`downloadData`), `access` (`getUrl`). No `remove`: see below.                                                                                         |
| Progress   | Yes, from `onProgress`: the bytes sent, summed across the parts of a multipart upload.                                                                                                                          |
| Platforms  | Browsers and React Native, where Amplify sends every request through XMLHttpRequest. In React Native, a picked file goes up as a Blob: `source.blob(await (await fetch(asset.uri)).blob())`, at the cost below. |

The React Native pattern costs memory. React Native's `fetch` reads a file URI into a native Blob: the bytes never enter the JavaScript heap, but Android's `BlobModule` reads the whole file into memory and iOS maps it where it can, for as long as the Blob lives (React Native 0.86 sources). A multipart upload slices that Blob without copying it. For a file too large to hold, upload through a transport that streams from disk, such as `@priemskiyyy/porter-react-native-blob-util` with `@priemskiyyy/porter-s3` against your backend.

Up to 5 MiB, `uploadData` sends one PutObject; above, a multipart upload of 5 MiB parts. The effect follows what each one does to the key:

- **One PutObject** may store the file from its first byte, so the effect is `unknown` before `uploadData` is called, and a refusal sets it back to `none`.
- **A multipart upload** creates the object only with CompleteMultipartUpload, which the SDK sends after every part. The effect is `unknown` until the first part is under way, because `@aws-amplify/storage` 6.17.0 loses a cancel that comes before its first request and then completes the upload anyway. Once `onProgress` reports the first bytes the effect goes back to `none`, and it turns `unknown` again, with the `finalizing` stage, when `onProgress` reports the last byte. That is when the last byte has left, not when S3 has acknowledged every part: the SDK sends four parts at once and reports bytes as they are sent. So a part that fails after the last byte left, which is nearly every part failure of a file of a few parts, leaves the effect `unknown`, and Porter does not retry a `create` from there. In runs against a local stub, a `create` of 12 and 32 MiB whose part 2 or part 7 answered 500 was not retried, and an `upsert` of 12 MiB was retried and succeeded. A `create` is retried after a part failure only when it fails before the last part's bytes have left, as for a file of many parts refused early. From `unknown` no refusal sets the effect back: the error may answer the completion or the HEAD the SDK sends after it to check the size, and a 403 to that HEAD follows a stored object.

## How a failure is mapped

A StorageError from S3 is named by S3's error code, or by its status for a HEAD, which has no body, and carries the status in `metadata.httpStatusCode`. The name counts first where it means one thing, then the status. The SDK's error is the `cause`; Porter's message carries none of its text, only the status.

| Amplify answers                                                                                                                                                               | Porter code                                               | Effect of a failed write |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | ------------------------ |
| `ERR_NETWORK` (no response), `ERR_ABORTED` (the browser aborted the request)                                                                                                  | `NETWORK`                                                 | `unknown`                |
| `NoCredentials`, `NoIdentityId` (no session, or no identity for its path)                                                                                                     | `UNAUTHORIZED`                                            | `none`                   |
| 401, 403                                                                                                                                                                      | `UNAUTHORIZED`                                            | `none`                   |
| 404 (`NoSuchKey`, `NotFound`, `NoSuchBucket`)                                                                                                                                 | `NOT_FOUND`; `stat`, `read` and `access` answer `missing` | `none`                   |
| 409 (`ConditionalRequestConflict`: a concurrent write, which S3 says to retry)                                                                                                | `UNAVAILABLE`                                             | `none`                   |
| `NetworkError` (Node and server rendering, where the fetch handler has no response)                                                                                           | `NETWORK`                                                 | `unknown`                |
| `EntityTooLarge`, `MetadataTooLarge` (400), `ObjectIsTooLarge` (the SDK's own 5 TB limit)                                                                                     | `SIZE_LIMIT`                                              | `none`                   |
| 501 `NotImplemented`                                                                                                                                                          | `UNSUPPORTED`                                             | `unknown`                |
| A validation error the SDK raises before it sends anything (`NoAmplifyContextError`, `InvalidStoragePathInput`, `NoBucket`, `NoRegion`, `InvalidStorageBucket`, and the like) | `PROVIDER`                                                | `none`                   |
| `RequestTimeout` (400: the connection sent nothing for too long)                                                                                                              | `NETWORK`                                                 | `none`                   |
| `ExpiredToken`, `InvalidToken` (400)                                                                                                                                          | `UNAUTHORIZED`                                            | `none`                   |
| 412 (`PreconditionFailed`: the object exists in `create` mode)                                                                                                                | `ALREADY_EXISTS`                                          | `unknown`                |
| 429                                                                                                                                                                           | `RATE_LIMITED`                                            | `none`                   |
| 503 `SlowDown`                                                                                                                                                                | `RATE_LIMITED`                                            | `unknown`                |
| Any other 5xx                                                                                                                                                                 | `UNAVAILABLE`                                             | `unknown`                |
| Any other 3xx or 4xx                                                                                                                                                          | `PROVIDER`                                                | `none`                   |
| Any other error                                                                                                                                                               | `PROVIDER`                                                | `unknown`                |
| A `read` longer than `size.maximum`                                                                                                                                           | `SIZE_LIMIT`                                              |                          |

The effects are those of one PutObject. A multipart upload fails with `none` once its first part is under way and before its last byte has left, with `unknown` before that and after it, whatever the error, unless S3 refused the request. A write whose custom metadata cannot be an HTTP header fails `UNSUPPORTED` with effect `none`, before `uploadData` is called: S3 sends each entry as an `x-amz-meta-<name>` header, so a name must be an HTTP token and a value printable US-ASCII, as S3 documents for user metadata. Otherwise the SDK fails locally, and reports `PROVIDER` or, on the fetch handler, `NETWORK`, with no request sent. Porter retries `NETWORK`, `RATE_LIMITED` and `UNAVAILABLE`, and after an `unknown` effect only in `upsert` mode. A 412 leaves `unknown`: the SDK retries a PutObject that got no answer, and S3 refuses the replay of one that already stored the file, so `ALREADY_EXISTS` cannot tell your own write from another one.

The same replay can end in another refusal, and then the effect is `none` for a file that may be stored. If the first PutObject stored the file and its answer was lost, the SDK sends it again, and a 403, a 429 or an `ExpiredToken` on that second request reads as a refusal. In a run against a local stub the object was stored while the write failed `UNAUTHORIZED` or `RATE_LIMITED` with effect `none`. The SDK's error does not carry how many times it sent the request, so the adapter cannot tell, and no status separates the two cases: a 403 is also the usual first refusal. A `create` refused this way is not retried by Porter after a 412, and a rare `upsert` is retried, which is harmless.

## What Porter does not normalize

- **No remove.** In `@aws-amplify/storage` 6.17.0, `remove({ path })` lists `path/` first and, when any object lives under it, deletes every object under that prefix instead of the object itself. A Porter key can be the prefix of other keys (`file("albums")` beside `scope("albums")`), and a check before the call would race it. S3 also answers a missing key like a removed one, so `removed` and `missing` could not be told apart. Where your keys never nest, call `native.remove` yourself.
- **Each write has its own entry in Amplify's resumable-uploads cache.** The client `uploadData` always passes its own cache (localStorage in a browser, AsyncStorage in React Native), which Porter cannot turn off, and keeps a multipart upload that failed there for an hour, with its parts on S3. The cache key is a hash of the options, then the size, content type, bucket and path, never the bytes, so the adapter passes one more option, `porterWrite`: a random value made once per write and sent with every attempt of it. `uploadData` sends nothing of it to S3 and stores nothing of it; it only hashes it into the key. A write's retry therefore finds its own upload, and the SDK lists the parts S3 holds and sends only the rest, while another write of the same size and type to the same key starts a new upload. This rests on one assumption: that the SDK hashes an option it does not know into the key, as `@aws-amplify/storage` 6.8.0 (aws-amplify 6.14.0) and 6.17.0 do. If a later version stops, the old risk returns: within an hour of a failed multipart upload, another write of the same size, type and custom metadata to the same key would complete with that upload's parts. The hash is a CRC32, so two writes can also share an entry through a collision, one chance in about four billion.
- **A cancel cleans up; it never rolls back.** Cancelling a write cancels its task: a PutObject in flight is aborted, and a multipart upload is dropped from the cache and aborted on S3, which frees its parts. Neither undoes an object S3 already committed, so a cancelled PutObject ends `unknown`, and a multipart upload cancelled before its last byte ends `none`.
- **A failed multipart upload leaves its parts on S3** until your bucket's lifecycle rule for incomplete multipart uploads removes them. After one part fails the SDK cannot stop the task, because `cancel()` does nothing once a task failed, so its other part uploads keep running, up to the rest of the file, after the transfer has failed.
- **The SDK retries each request itself**, up to three attempts with jittered backoff, on a network error, a 429 or throttling code, a 5xx or a clock skew, before Porter sees the failure. Porter's retry comes on top; `retry: { attempts: 1 }` on the Porter leaves retrying to the SDK. A task is never paused.
- **Custom metadata keys come back lowercase.** S3 sends user metadata as `x-amz-meta-*` headers, so `stat` reports `album` for `Album`, while the write's result reports the keys as you wrote them. In a browser, the SDK sees only the headers your bucket's CORS rules expose.
- **Progress needs the XHR handler.** In a browser and in React Native the SDK sends requests through XMLHttpRequest and reports upload progress. The handler Node and server rendering use, and bundlers that ignore the package's `browser` field, has none, according to `@aws-amplify/storage`'s source: a single PutObject reports its size at the end, and a multipart upload stays `unknown` for its whole run. If it fails there, S3's own refusal of the upload or of a part sets the effect to `none`, and an error that can come after S3 assembled the object leaves it `unknown`: one of the HEAD that the SDK sends afterwards, which it names after the bare status, and `NoSuchUpload`.
- **A missing object needs `s3:ListBucket`.** According to AWS's documentation, S3 answers a HEAD or GET of a missing key with 403 instead of 404 when the caller may not list the bucket, so `stat`, `read` and `access` fail `UNAUTHORIZED` for it, and Amplify Gen 2 maps `getProperties` to the `list` action. `access` also needs it, since it heads the object first. Not observed against S3.
- **A read asks for one byte past its maximum**, as `bytesRange: { start: 0, end: size.maximum }`, so no more than that is downloaded. S3 answers any range of an empty object with 416, which reads as no bytes. In React Native, whose Blob has no `arrayBuffer()`, the bytes are read through `FileReader`, which React Native implements natively.
- **`access` signs a GET URL** with `validateObjectExistence`, so a missing object answers `missing` after a HEAD. `expires` is the SDK's `expiresAt`, which Amplify shortens to the credentials' own expiry, and `release` frees nothing.
- **A missing bucket reads as a missing file** for `stat`, `read` and `access`: S3 answers both with 404.
- **`stat` and `access` take no signal** in the SDK: a cancelled or timed-out call answers at once, and the request runs to its end, with no timeout of its own; in a run against a stub, a HEAD that never answered was still pending after 1.5 seconds. A read's signal cancels its download task.
- **The write result** reports no `modified` time, since `uploadData` answers none, and the type Amplify stored: the write's own, else a guess from the path's extension, else `application/octet-stream`. The guess exists from `@aws-amplify/storage` 6.9.6, so the same untyped write is stored as `application/octet-stream` by older releases, and its table maps `.ts` to `video/mp2t` and `.js` to `text/javascript`. Give the write a content type when it matters.
- **The resumable-uploads token comes from the Porter clock.** Each write's token is drawn from `clock.random()` at its first attempt. A test clock whose `random` is constant gives every write the same token, and so the same resumable upload; use a clock with varying values when tests write equal files to one key.
- **Access rules, the session and the identity are Amplify's.** A refusal reaches Porter only as its code.

## Tests

- Ran: unit tests of the path and prefix mapping, both modes, the effects of one PutObject and of a multipart upload, every error mapping, retries, the resumed multipart upload, two writes to one key keeping their own uploads, cancellation, reads, including through React Native's FileReader, URLs and coldness, against an in-process fake modelled on `@aws-amplify/storage` 6.17.0 from aws-amplify 6.22.0 (`src/fakeAmplifyStorage.fixture.ts`), whose four part executors report bytes before S3 acknowledges a part; the shared conformance suite, without the two remove checks, which do not apply; and typecheck contracts that the installed aws-amplify 6.22.0 functions fit `AmplifyStorageLike`.
- Also ran: the built adapter through the real aws-amplify 6.22.0 against a local stub of S3, with XMLHttpRequest and with fetch, for the multipart retries, the metadata refusal, `NetworkError` and the 501 and `EntityTooLarge` answers, and its conformance suite against aws-amplify 6.9.0, 6.13.6 and 6.14.0: it fails on the first two and passes on 6.14.0.
- Not run: nothing reached a real bucket or the Amplify sandbox, nothing ran in a browser, and nothing ran on a React Native device. S3's answers (412 for an existing object, 416 for a range of an empty object, lowercase metadata keys) and the upload progress events the platforms send are read from the SDK's and React Native's sources, not observed.

## License

MIT
