# @priemskiyyy/porter-supabase

Supabase Storage for Porter: writes, stats, reads, removals and signed URLs over one bucket, through the supabase-js storage client your app already created and signed in. Porter never imports supabase-js, never creates a client and never touches its session. Supabase itself refuses to overwrite a file in `create` mode, so both write modes are real.

## Installation

```sh
pnpm add @priemskiyyy/porter @priemskiyyy/porter-supabase @supabase/supabase-js
```

supabase-js is an optional peer, from 2.95.0 up to 3. Its storage client takes fetch parameters in `download` from 2.95.0, and the adapter passes them.

## Create a storage

```ts
import { Porter, source } from "@priemskiyyy/porter";
import { supabase } from "@priemskiyyy/porter-supabase";
import { createClient } from "@supabase/supabase-js";

const client = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const porter = new Porter({
  storages: {
    photos: supabase({ sdk: client.storage, bucket: "photos" }),
  },
});

const transfer = porter
  .storage("photos")
  .file("cat.jpg")
  .write(source.blob(picked), { mode: "create" });
```

Creating the storage calls nothing, not even `from`: the bucket's file API is built when an operation runs.

## Options

| Option             | Type                  | Default  | Meaning                                                                                 |
| ------------------ | --------------------- | -------- | --------------------------------------------------------------------------------------- |
| `sdk`              | `SupabaseStorageLike` | required | Your app's `supabase.storage`. `native` hands it back with its type.                    |
| `bucket`           | `string`              | required | An existing bucket; every key is a path inside it.                                      |
| `access.expiresIn` | `number`              | `3600`   | Whole seconds a signed URL works. Anything else throws `INVALID_CONFIGURATION` at once. |

## Capabilities

| Capability | Supabase                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sources    | `blob`, `bytes`. No `uri`: supabase-js takes a Blob or bytes and cannot stream a file URI.                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Modes      | `create` (an upload with `upsert: false` onto an existing path is refused by Supabase), `upsert`.                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Operations | `write` (`upload`), `stat` (`info`), `read` (`download`), `remove`, `access` (`createSignedUrl`).                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Progress   | 0 of the total when the upload starts, the total when Supabase answers. supabase-js uploads through fetch, which reports nothing in between.                                                                                                                                                                                                                                                                                                                                                                                                      |
| Platforms  | Browsers and Node. In React Native, write `bytes`: a `blob` write fails `UNSUPPORTED` with effect `none` before any request, because React Native's `FormData` sends a Blob part without its bytes and supabase-js notes that Blob and FormData uploads do not work there. For a file URI in React Native, use `@priemskiyyy/porter-tus` against Supabase's resumable upload endpoint, or `@priemskiyyy/porter-http` with a native transport and signed upload URLs from `createSignedUploadUrl`, so the file never loads into JavaScript memory. |

## How a failure is mapped

The Storage API often answers HTTP 400 with the real status in the body's `statusCode`, so a numeric `statusCode` counts first and the HTTP `status` second. The supabase-js error is the `cause`; its message never goes into Porter's.

| Supabase answers                                                    | Porter code                                                                        | Effect of a failed write |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------ |
| 409, or a code naming a duplicate (`Duplicate`, `...AlreadyExists`) | `ALREADY_EXISTS`                                                                   | `none`                   |
| 401, 403 (including a row-level security refusal)                   | `UNAUTHORIZED`                                                                     | `none`                   |
| 404 for a file                                                      | `NOT_FOUND` for a write; `missing` for stat, read, remove and access               | `none`                   |
| 404 for the bucket (`NoSuchBucket`)                                 | `NOT_FOUND`. Also what a stat and a read get for a login that has ended, see below | `none`                   |
| 413                                                                 | `SIZE_LIMIT`                                                                       | `none`                   |
| 415                                                                 | `CONTENT_TYPE_REJECTED`                                                            | `none`                   |
| 429                                                                 | `RATE_LIMITED`                                                                     | `none`                   |
| 400 with the code `InvalidJWT` (an expired or invalid session)      | `UNAUTHORIZED`                                                                     | `none`                   |
| 400 with the code `InvalidKey`                                      | `UNSUPPORTED`: Supabase does not take this key, see below                          | `none`                   |
| Any other 4xx, including 402 and 423 (`ResourceLocked`)             | `PROVIDER`                                                                         | `none`                   |
| 5xx                                                                 | `UNAVAILABLE`                                                                      | `unknown`                |
| `StorageUnknownError` wrapping a fetch `TypeError`                  | `NETWORK`                                                                          | `unknown`                |
| A download whose body breaks off, which rejects with a `TypeError`  | `NETWORK`                                                                          | none, it is a read       |
| Any other `StorageUnknownError`                                     | `PROVIDER`                                                                         | `unknown`                |

A read larger than its `size.maximum` fails with `SIZE_LIMIT`. Remove answers `missing` when Supabase lists nothing removed and the object is not there; when the object is still there, a delete policy refused it silently, and remove fails `UNAUTHORIZED`. If that follow-up lookup fails with anything but a missing object, remove fails with that error.

## What Porter does not normalize

- **An upload in flight cannot be stopped.** supabase-js 2.117.2 takes no signal for `upload`. Cancelling ends the transfer at once with effect `unknown`, and the upload may still complete.
- **A read downloads the whole object first.** supabase-js buffers the download into a Blob; `size.maximum` is checked before its bytes are copied into JavaScript memory, not before they are downloaded. In React Native, whose Blob has no `arrayBuffer()`, the bytes are read through `FileReader`, which React Native implements natively.
- **Custom metadata keys come back camelized.** supabase-js camelizes every key `info` answers, custom ones included, so `album_name` is read back as `albumName`. Use camelCase keys. Only string values are reported.
- **Supabase takes few characters in a key:** ASCII letters, digits, spaces and `_ - . / ! * ' ( ) & $ @ = ; : + , ?`. It refuses every other key, such as `東京.txt`, `Report #3.pdf`, `100%.txt` or `[a].txt`, and the write fails `UNSUPPORTED` with effect `none`. Give a file of a user's a key of your own, and keep its name in the custom metadata, which takes any alphabet.
- **Keys are percent-encoded segment by segment** in every URL the adapter sends, because storage-js 2.117.2 puts a path into the URL as it is, so `a?1.png` and `a?2.png` name their own objects. `remove` sends its names in a JSON body, unencoded. The URL that `access()` signs is repaired for a `?`, which storage-js escapes twice.
- **Custom metadata is sent as UTF-8.** For a `bytes` write the adapter builds the `x-metadata` header itself, because supabase-js encodes it with `btoa` in a browser or React Native, which stores `Müller` as `M\uFFFDller` and throws on `日本`. A Blob write uses supabase-js's own form field. According to the Storage server's source, it reads the header as UTF-8 JSON and drops metadata it cannot parse without an error.
- **Every upload is stored with `cache-control: max-age=3600`**, supabase-js's default, which the adapter does not change. A browser or a CDN may serve an older response of an overwritten object for up to an hour, and so may the URL `access()` signs. The adapter's `read` asks the browser to revalidate (`cache: "no-cache"`), so it sees an overwrite; CDN staleness after an overwrite was not tested.
- **A login that has ended is told that the bucket does not exist.** Supabase answers `Bucket not found` to the stat and the read of an expired or broken token, and `UNAUTHORIZED` to everything else. The adapter fails with `NOT_FOUND` in both cases, so that no file looks `missing` that is there. supabase-js renews its own session, so this mostly concerns an `accessToken` of your own.
- **A file that no policy shows is `missing`** for stat, read, remove and access. Supabase does not say that it is there.
- **A Blob is typed by itself.** supabase-js sends a Blob as a form part of its own type and ignores `contentType`, so when a write names another type the adapter retypes the Blob with `slice`, without a copy. Bytes without a type are sent as `application/octet-stream`, not supabase-js's `text/plain` default.
- **Retry-After is not seen.** The supabase-js error carries no headers, so a 429 waits Porter's own backoff.
- **The write result reports no `modified` time**, since the upload answer has none; `stat` reports Supabase's `lastModified`.
- **A signed URL's expiry is Porter's estimate**, taken on the Porter clock before signing, so it errs early, never late.
- **Row-level security decides who may write.** A create needs `insert` on `storage.objects`; an upsert also needs `select` and `update`.

## Tests

- Ran: unit tests of mapping, modes, effects, errors, coldness and cancellation against an in-process fake modelled on `@supabase/storage-js` 2.117.2 (`src/fakeSupabaseStorage.fixture.ts`), including the browser's HTTP cache, `btoa` and the server's `decodeURI` of a signing path; the shared conformance suite; and a typecheck that the real `createClient(url, key).storage` of supabase-js 2.117.2 fits `SupabaseStorageLike`. The built adapter also ran through the real supabase-js 2.117.2 against a local stub modelled on the Storage server's source, and in Node 22 against a local server that ends the connection in the middle of a download.
- Against a real server: `pnpm test:integration` runs the adapter in Chromium against Supabase's own Storage server 1.112 in Docker: the shared conformance suite, both write modes, metadata in any alphabet, a login that ended, policies, a bucket's limits, and which keys it takes and signs. The row-level security, the errors and the statuses above are what it answered, except 429 and 5xx, which come from the supabase-js source.
- Not run: a project on supabase.com, and React Native on a device.

## License

MIT
