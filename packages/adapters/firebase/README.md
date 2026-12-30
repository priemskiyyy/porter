# @priemskiyyy/porter-firebase

Firebase Storage for Porter. It writes through the `firebase/storage` functions and the storage instance your app already set up: a write is a resumable upload task with progress, and reads, stats, removals and download URLs go through the same functions. Porter never imports, initializes or configures Firebase.

## Installation

```sh
pnpm add @priemskiyyy/porter @priemskiyyy/porter-firebase firebase
```

`firebase` 12 or 13 is an optional peer dependency: the adapter only types it.

## Create a storage

```ts
import { Porter, source } from "@priemskiyyy/porter";
import { firebase } from "@priemskiyyy/porter-firebase";
import { initializeApp } from "firebase/app";
import {
  deleteObject,
  getBytes,
  getDownloadURL,
  getMetadata,
  getStorage,
  ref,
  uploadBytesResumable,
} from "firebase/storage";

const app = initializeApp(firebaseConfig);

const porter = new Porter({
  storages: {
    photos: firebase({
      sdk: {
        ref,
        uploadBytesResumable,
        getMetadata,
        getBytes,
        deleteObject,
        getDownloadURL,
      },
      storage: getStorage(app),
    }),
  },
});

const transfer = porter
  .storage("photos")
  .scope("albums", "summer")
  .file("cat.jpg")
  .write(source.blob(picked), {
    mode: "upsert",
    metadata: { custom: { owner: "ada" } },
  });
```

Passing the functions by name lets your bundler drop the rest of the module; `import * as FirebaseStorage from "firebase/storage"` works too. The storage keeps both as `native`, with their real types: `{ sdk, storage }`.

## Options

| Option    | Type                           | Description                                                                                                          |
| --------- | ------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| `sdk`     | `FirebaseStorageFunctionsLike` | `ref`, `uploadBytesResumable`, `getMetadata`, `getBytes`, `deleteObject` and `getDownloadURL` from firebase/storage. |
| `storage` | `FirebaseStorageLike`          | The instance `getStorage(app)` or `getStorage(app, "gs://bucket")` answered. Keys are paths in its bucket.           |

## Capabilities

| Capability | Value                                                                                                                                                                                    |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sources    | `blob`, `bytes`, handed to `uploadBytesResumable` as they are; a Blob from another realm is refused                                                                                      |
| Modes      | `upsert`                                                                                                                                                                                 |
| Operations | `write`, `stat`, `read`, `remove`, `access`                                                                                                                                              |
| Progress   | Yes, from the task's snapshots: up to 256 KiB is one request that reports once stored, larger uploads report as each chunk is sent, and the number can drop when the SDK retries a chunk |
| Platforms  | Browsers, through the firebase JS SDK 12. React Native apps use `@priemskiyyy/porter-firebase-react-native`                                                                              |

`create` is not offered. The client SDK always overwrites, and although Security Rules can refuse an overwrite, the adapter cannot see them: a write such a rule refuses fails with `UNAUTHORIZED`, not `ALREADY_EXISTS`.

The SDK retries a failing upload itself, silently: it reports nothing while it does. `storage.maxUploadRetryTime` is 10 minutes by default, but it is not the total. A failing resumable chunk waits one second, then doubles the wait until the next wait would pass the setting, so it can run well beyond it: against a local stub, a chunk that always answered 503 ended after about 7 seconds with the setting at 3 seconds, and by that rule the default gives about 17 minutes. A multipart request or a dropped connection ended at about the setting. The SDK then fails with `storage/retry-limit-exceeded`, which Porter maps to `NETWORK`. Porter's own retry then starts a new upload task from the first byte, because an ended task cannot be resumed. Set `retry: { attempts: 1 }` on the Porter to leave retrying to the SDK, or lower `maxUploadRetryTime` to let Porter's backoff take over sooner.

## How a failure is mapped

| Firebase code                                                                   | Porter code                                                         | Write effect                              |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------- | ----------------------------------------- |
| `storage/object-not-found`                                                      | `NOT_FOUND`; `stat`, `read`, `remove` and `access` answer `missing` | `unknown`                                 |
| `storage/unauthorized`, `storage/unauthenticated`, `storage/unauthorized-app`   | `UNAUTHORIZED`                                                      | `none`, or `unknown` once bytes were sent |
| `storage/quota-exceeded`                                                        | `QUOTA_EXCEEDED`                                                    | `none`, or `unknown` once bytes were sent |
| `storage/invalid-argument`                                                      | `PROVIDER`                                                          | `none`                                    |
| `storage/no-download-url`                                                       | `UNSUPPORTED`: the object has no download token, so `access` fails  |                                           |
| `auth/network-request-failed`, from your app's token provider                   | `NETWORK`                                                           |                                           |
| `storage/retry-limit-exceeded`                                                  | `NETWORK`, retried by Porter                                        | `unknown`                                 |
| `storage/canceled`                                                              | `CANCELLED`                                                         | `unknown`                                 |
| `storage/invalid-checksum`, `storage/server-file-wrong-size`, `storage/unknown` | `PROVIDER`                                                          | `unknown`                                 |
| Any other code or thrown value                                                  | `PROVIDER`                                                          | `unknown`                                 |
| A `read` longer than `size.maximum`                                             | `SIZE_LIMIT`                                                        |                                           |

The SDK's error stays the `cause`; Porter's message carries none of its text, which names the object path and the server's answer. A write cancelled mid-upload cancels its task and ends `cancelled` with an `unknown` effect: the server may already hold the file. The SDK ends a cancelled task only when its request aborts, a moment after `cancel()` returns, and if the final chunk was already stored the file stays.

A refusal does not always mean nothing was kept. If the last chunk is stored and its answer is lost, the SDK asks for the object's metadata, and a Security Rule that allows writes but not reads refuses that request with `storage/unauthorized`. In a probe against a local stub the object was stored while the SDK reported the refusal. So the effect is `none` only while the SDK counts no byte as sent, and `unknown` afterwards. A file of at most 256 KiB goes in one request, whose bytes the SDK counts only when it succeeds, and which it sends again by itself when the answer is lost, two seconds later at the earliest (12.0.0 to 12.19.0). With rules that allow a create and refuse an overwrite, the second request is refused by the file that the first one stored. So a refusal of such a file is `none` within its first two seconds and `unknown` after that.

Some rows cannot come from a write in firebase 12.19.0 or 13.5.1. An upload's 404, 409 or 412 arrives as `storage/unknown` with the HTTP status on the error, not as `storage/object-not-found`, and `storage/invalid-argument` and `storage/invalid-checksum` have no thrower on the upload path. Those rows apply to the other operations, or to no operation.

## What Porter does not normalize

- Security Rules, App Check and the signed-in user are the app's; a refusal reaches Porter only as its code.
- `access` answers the object's download URL. It lasts until its token is revoked in the Firebase console, so `expires` is `null` and `release` frees nothing.
- `read` downloads through `getBytes`, which in a browser needs the bucket's CORS configuration. It asks for one byte past `size.maximum`, since `getBytes` truncates to its limit instead of failing. That request carries a `Range` header, which Cloud Storage answers with 416 for an empty object according to public reports, not observed against a real bucket; the SDK raises it as `storage/unknown` with status 416, and the adapter reads exactly that as an empty file.
- `stat`, `read`, `remove` and `access` take no signal in the SDK: a cancelled or timed-out call answers at once, and the SDK's request runs to its end.
- `modified` is the object's `updated` time, `contentType` is what the server stored (the SDK sends `application/octet-stream` when neither the write nor the Blob names one), and `custom` is its custom metadata.
- An upload task is never paused, and the SDK's own retry windows stay as the app set them.
- **A write hangs while your app's auth cannot supply a token.** The SDK resolves the auth and App Check tokens without a rejection handler, so when the token provider rejects (for example `auth/network-request-failed` while offline) the upload task sends nothing, reports no error and stays `running`, and the SDK raises an unhandled promise rejection, which ends a Node process. No code in the adapter can see it. Set `timeout` on the write. Reads and removals reject with the auth error instead, and `auth/network-request-failed` is mapped to `NETWORK`.
- **A Blob from another realm is refused.** The SDK keeps the data of a Blob only when it is `instanceof Blob` in its own realm, and uploads any other, such as one created in an iframe or by jsdom, as the nine bytes `undefined` while the write reports success. The adapter fails such a write with `UNSUPPORTED` and effect `none`; write `source.bytes(new Uint8Array(await blob.arrayBuffer()))` instead.
- **A file that changes or disappears during an upload is not `SOURCE_UNREADABLE`.** According to the SDK's source, a failed body read becomes a network error that the SDK retries until its retry window ends, so the write fails with `NETWORK` after minutes.
- **App Check refusals may read as `storage/unauthenticated`.** According to the SDK's source, `storage/unauthorized-app` is told apart by the response text, which browsers do not expose over HTTP/2. Both codes map to `UNAUTHORIZED`.
- **`access` needs a download token.** An object written without one, for example by the Admin SDK or `gsutil`, has no download URL, and `access` fails with `UNSUPPORTED`.

## Tests

Ran: the unit tests against an in-process fake modelled on firebase 12.19.0 (`@firebase/storage` 0.14.5), covering progress, metadata, effects, every error mapping, cancellation and unsubscribing; the shared conformance suite, without the create check, which does not apply; and typecheck contracts against the types of firebase 13.5.1. The built adapter also ran through the real firebase 12.19.0 SDK in Node against a local stub of the Storage REST API: the conformance suite, and the refused-metadata, empty-object and foreign-Blob cases above. The storage package of 13.5.1, `@firebase/storage` 0.14.7, uploads with the same code, compared line by line. On 30 December 2026 the built adapter also ran in Node, by hand, against the Storage emulator of firebase-tools 16.0.1: the conformance suite, Security Rules that refuse, by size and by sign-in, an empty file, 3 MiB in chunks, UTF-8 in keys and metadata. All of it was as described here. The emulator itself cannot read back a key with a `%`. Not run: a real bucket or a browser.

## License

MIT
