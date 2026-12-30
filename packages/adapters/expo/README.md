# @priemskiyyy/porter-expo

Expo for Porter, over the `expo-file-system` module your app already has: a storage over the app's own files, and an upload transport that streams file URIs from disk natively, never loading them into JavaScript memory.

## Installation

```sh
npx expo install expo-file-system
pnpm add @priemskiyyy/porter @priemskiyyy/porter-expo @priemskiyyy/porter-http
```

It works with Expo SDK 57 and 58. On 57 it needs expo-file-system 57.0.5 or later, which fixed the iOS permissions of `bytes()`, and `read` uses that. On 58 it needs 58.0.15 or later: before it, iOS reported the progress of an upload as `bigint`.

## Create a storage

```ts
import { Porter } from "@priemskiyyy/porter";
import { expoFileSystem, expoTransport } from "@priemskiyyy/porter-expo";
import { http } from "@priemskiyyy/porter-http";
import * as FileSystem from "expo-file-system";

export const porter = new Porter({
  storages: {
    drafts: expoFileSystem({ sdk: FileSystem, directory: "drafts" }),
    photos: http({
      transport: expoTransport({ sdk: FileSystem }),
      modes: ["create"],
      prepare: (intent, { signal }) => api.uploads.sign(intent, { signal }),
    }),
  },
});
```

## Options

| Option                     | Type                 | Description                                                          |
| -------------------------- | -------------------- | -------------------------------------------------------------------- |
| `expoFileSystem.sdk`       | `ExpoFileSystemLike` | The `expo-file-system` module (its `File` and `Directory`)           |
| `expoFileSystem.directory` | `string`             | The folder of `Paths.document` the storage owns, `porter` by default |
| `expoTransport.sdk`        | `ExpoFileSystemLike` | The same module, for its upload tasks                                |

`directory` is one folder name or a `/`-separated path of them, with no empty, `.` or `..` part, no backslash and no control character; anything else throws `PorterError` with `INVALID_CONFIGURATION` when the storage is created, so a storage can never root itself outside `Paths.document`.

## Capabilities

| Capability | `expoFileSystem`                                                 | `expoTransport`                                                                                                 |
| ---------- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Sources    | `uri` (copied natively), `bytes`                                 | `uri` (streamed from disk when sent whole; a byte range is read into memory and staged), `bytes` (staged first) |
| Modes      | `upsert` only                                                    | the adapter's                                                                                                   |
| Operations | `write`, `stat`, `read`, `remove`, `access` (the file's own URI) | raw and multipart requests, byte ranges by staging                                                              |
| Progress   | One step, when the file is moved into place                      | The upload task's `onProgress`                                                                                  |
| Platforms  | iOS and Android (only iOS has run)                               | iOS and Android (only iOS has run)                                                                              |

A write stages its bytes in the cache folder and moves them into place, so a crash never leaves half a file. The move onto an existing file removes the old one first on iOS and on Android, so a crash between the two leaves no file at the key rather than half of one. `create` is not offered: a filesystem move cannot refuse an existing file atomically on Android. The SDK names a form's file part after the file it sends, so the transport first copies the file natively into the cache folder under the name the plan signed.

## How a failure is mapped

| Situation                                          | Code                                                                                                                                                                                                                                                                                                                                                                   |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A key that names an existing folder                | `ALREADY_EXISTS`, before anything moves; iOS would delete the folder                                                                                                                                                                                                                                                                                                   |
| A source URI that cannot be read                   | `SOURCE_UNREADABLE`; a `file://` URI that holds no file is refused before any upload, so it is never retried as `NETWORK`                                                                                                                                                                                                                                              |
| A copy that comes out empty for a file that is not | `SOURCE_UNREADABLE`, before the destination is touched or anything is sent: on Android a cloud drive may serve a `content://` URI as a pipe, which the SDK copies as nothing. It is told from an empty file by the `size` of the source, or by what the SDK says of the file, so pass the picker's size: when neither knows, the empty copy is taken for an empty file |
| A URI the SDK cannot make a file of                | `SOURCE_UNREADABLE`, before any upload; iOS throws for a photo library URI                                                                                                                                                                                                                                                                                             |
| A byte range the file cannot fill                  | `SOURCE_UNREADABLE`, before any upload: the SDK answers a short read like a whole one                                                                                                                                                                                                                                                                                  |
| A cache folder or staged copy that fails           | `PROVIDER`, before any upload, so the effect stays `none`                                                                                                                                                                                                                                                                                                              |
| A write the device's full disk cannot stage        | `PROVIDER`, before the destination is touched, so the effect stays `none`; also when Android keeps only the beginning of the bytes and throws nothing                                                                                                                                                                                                                  |
| A signed form name that cannot be sent             | `PROVIDER`, before anything is staged: a file name that is a path, or a file name, field name or field key holding a quote or a control character, which iOS writes into a part header unescaped                                                                                                                                                                       |
| A `directory` that could leave `Paths.document`    | `INVALID_CONFIGURATION`, when the storage is created                                                                                                                                                                                                                                                                                                                   |
| A read over its maximum                            | `SIZE_LIMIT`, before the file is loaded                                                                                                                                                                                                                                                                                                                                |
| An upload with no response                         | `NETWORK`                                                                                                                                                                                                                                                                                                                                                              |
| An upload whose signal aborted                     | `CANCELLED`                                                                                                                                                                                                                                                                                                                                                            |

## What Porter does not normalize

- Custom metadata: a file keeps none, so `custom` comes back empty, and the content type comes from the extension. On Android, `File.type` is `null` for a name with a character outside letters, digits and `_ . - ( ) %`, so `contentType` is `null` there (according to the SDK's and Android's source; not run).
- Keys are file names: two keys that differ only by case, or by Unicode normalization, name one file on a case-insensitive volume such as the iOS simulator's, and a write to one replaces the other. Keep keys case- and normalization-stable. A Mac's default volume, which backs the iOS simulator, was measured case- and normalization-insensitive; an iOS device's has not been checked.
- File names with `[`, `]` or `|` fail on Android: every operation on such a key, and an upload of such a file URI unless it is percent-encoded, ends as `PROVIDER` or `SOURCE_UNREADABLE` with the effect `none`. According to the source of expo-file-system 57.0.7, the SDK leaves these three characters as they are in the URI and Android makes the file with `java.net.URI.create`, which refuses them. Of the printable characters up to U+00FF, only these three came out refused when the SDK's own path code and `URI.create` of a desktop Java 21 ran one after the other. Nothing of it ran on Android. Keep them out of keys and of `directory`.
- Two upserts of one key at the same time: the file that is moved last stays. Neither should fail for the other, according to the source of expo-file-system 57.0.7 and expo-modules-core 57.0.19: iOS, whose move fails when the file came back after it was deleted, runs all moves one after the other on one queue, and Android runs them side by side, with a rename that replaces what is there. A write can still answer the metadata of the other one, or a `size` of `null`, when it reads the file while the other move replaces it. All of this is inferred, and nothing of it ran on a device. Write a key from one place at a time if it matters.
- Background uploads: the transport uploads in a foreground session, so iOS stops an upload when the app is suspended, and the transfer ends with the effect it reached, which an `upsert` retries. expo-file-system defaults to a background session, but on iOS 26.5 that session sent a request once more when its connection closed unanswered, a `POST` included, and answered with the second response: a `create` whose first request was stored could come back refused by its own file.
- Resends on Android: according to the SDK's source, `sessionType` is ignored there and its OkHttp client keeps the default `retryOnConnectionFailure`. In a JVM probe with OkHttp 4.9.2, a server that read the whole `PUT` and closed the connection without answering got a second request when the host had two addresses, and one when it had one. A request whose connection dropped unanswered may therefore be sent again, and a `create` whose first request was stored can end `ALREADY_EXISTS`. The foreground session avoids the iOS resend only. Nothing here has run on Android.
- A multipart body's native progress counts its framing too, and the SDK adds a last sample of the file's size after the answer. The transport reports the native count clamped to the staged file's size, with that size as the total, so a form's progress reads at most 100% and can read a little ahead of the file.
- A cancel that lands before the native task starts is lost. According to the SDK's source it resets its cancelled flag when the task starts, and on iOS the start waits in a queue that other modules' calls share. Porter ends the transfer at the cancel, as `cancelled` with the effect `unknown`, and ignores the response; the upload may still go out.
- A byte range is read through a file handle. According to the SDK's source, on Android it opens a handle only for a plain file or a Storage Access Framework document, so a range of a `content://` URI from another provider, such as MediaStore or a share intent, fails as `SOURCE_UNREADABLE`. A `file://` URI is the portable kind.
- The SDK has no redirect hook, so a redirect is followed as the platform does. In probes with macOS URLSession and OkHttp 4.9.2, a redirected `POST` became a `GET` with no body after a 301, 302 or 303, and a `PUT` became a `GET` after a 303. A `2xx` from the page a redirect leads to is accepted as an upload, so sign URLs that do not redirect.
- Disk and memory: according to the SDK's source, an iOS multipart upload writes a full temporary copy into `Caches/uploads` on top of the copy this transport stages, so it needs about three times the file's size in disk, and that copy is left behind if the app is killed. The response is buffered whole before it is cut to the adapter's maximum. A byte range is read into JavaScript memory before it is staged, and a large `bytes` write runs on the JavaScript thread. Send large files as `uri` sources, and keep byte ranges to a part's size.
- Replacing a file deletes the old one and then renames the new one on both platforms, so a reader sees `missing` in the gap, and there is no `fsync`: "never half a file" holds for a killed process, not for a power loss. Staged copies in `porter-staging` in the cache folder survive a kill.

## Tests

The storage and the transport run against an in-process fake modelled on expo-file-system 57.0.7 and its iOS move semantics, and the storage passes the shared conformance suite. The transport passes the shared transport conformance suite, `testHttpTransport` from `@priemskiyyy/porter/testing`, with file URIs and with bytes. Both suites run a second time with a fake that writes and reads in a promise, as SDK 58 does, and a type contract holds the adapter to the declarations of 57.0.7 and 58.0.18. The fake resends a request in a background session as iOS does, so a transport that left the default would fail it. In the repository, `pnpm test:device` runs both suites in Expo Go on the iOS simulator, against an echo server on the Mac. The same checks passed as Release builds on an iPhone 12 Pro (iOS 18.3) and a Samsung Galaxy A14 (Android 15), with Expo SDK 57 and with 58. The fake models the iOS SDK only.

## License

MIT
