# @priemskiyyy/porter-react-native-blob-util

Bare React Native for Porter, over the `react-native-blob-util` module your app already links: a storage over the app's own files, and an upload transport that sends file URIs from disk natively, never loading them into JavaScript memory. It is the counterpart of `@priemskiyyy/porter-expo` for apps without Expo.

## Installation

```sh
pnpm add react-native-blob-util @priemskiyyy/porter @priemskiyyy/porter-react-native-blob-util @priemskiyyy/porter-http
cd ios && pod install
```

The adapter supports `react-native-blob-util` 0.25 and 1. Version 1 needs React Native 0.84 or newer with the New Architecture; on Android, prefer it for uploads, for the reason under [What Porter does not normalize](#what-porter-does-not-normalize).

## Create a storage

```ts
import { Porter } from "@priemskiyyy/porter";
import { http } from "@priemskiyyy/porter-http";
import {
  blobUtilFileSystem,
  blobUtilTransport,
} from "@priemskiyyy/porter-react-native-blob-util";
import ReactNativeBlobUtil from "react-native-blob-util";

export const porter = new Porter({
  storages: {
    drafts: blobUtilFileSystem({
      sdk: ReactNativeBlobUtil,
      directory: "drafts",
    }),
    photos: http({
      transport: blobUtilTransport({ sdk: ReactNativeBlobUtil }),
      modes: ["create"],
      prepare: (intent, { signal }) => api.uploads.sign(intent, { signal }),
    }),
  },
});
```

## Options

| Option                         | Type           | Description                                                               |
| ------------------------------ | -------------- | ------------------------------------------------------------------------- |
| `blobUtilFileSystem.sdk`       | `BlobUtilLike` | The `react-native-blob-util` default export (`fetch`, `wrap` and `fs`)    |
| `blobUtilFileSystem.directory` | `string`       | The folder of `fs.dirs.DocumentDir` the storage owns, `porter` by default |
| `blobUtilTransport.sdk`        | `BlobUtilLike` | The same module, for its native requests                                  |

`directory` is one folder name or a `/`-separated path of them, with no empty, `.` or `..` part, no backslash and no control character; anything else throws `PorterError` with `INVALID_CONFIGURATION` when the storage is created, so a storage can never root itself outside `fs.dirs.DocumentDir`.

## Capabilities

| Capability | `blobUtilFileSystem`                                          | `blobUtilTransport`                                                   |
| ---------- | ------------------------------------------------------------- | --------------------------------------------------------------------- |
| Sources    | `uri` (copied natively with `fs.cp`), `bytes`                 | `uri` (read from disk natively); bytes and Blobs go to `xhrTransport` |
| Modes      | `upsert` only                                                 | the adapter's                                                         |
| Operations | `write`, `stat`, `read`, `remove`, `access` (a `file://` URI) | raw and multipart requests, byte ranges sliced by `fs.slice` first    |
| Progress   | One step, when the file is moved into place                   | The request's `uploadProgress`                                        |
| Platforms  | iOS and Android                                               | iOS and Android                                                       |

A write stages its bytes in the cache folder and moves them into place, so a crash never leaves half a file. `create` is not offered: Android's `mv` deletes an existing file before it moves.

## How a failure is mapped

| Situation                                                      | Code                                                                                                                                                    |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A key that names an existing folder                            | `ALREADY_EXISTS`, before anything moves; `unlink` would delete the folder                                                                               |
| A source path that holds no file, or one that cannot be opened | `SOURCE_UNREADABLE`, before any request; the SDK would send an empty body                                                                               |
| A copy that comes out missing or short                         | `SOURCE_UNREADABLE`, before any request: a range the file cannot fill, or an iOS asset the SDK cannot resolve                                           |
| A signed form name that cannot be sent                         | `PROVIDER`, before any request: a file name, field name or field key with a quote or a control character, which iOS writes into a part header unescaped |
| A signed URL that is not `http` or `https`                     | `UNSUPPORTED`, before any request; the SDK would read a `file:` URL from disk                                                                           |
| A `directory` that could leave the documents folder            | `INVALID_CONFIGURATION`, when the storage is created                                                                                                    |
| A write the device's full disk cannot stage                    | `PROVIDER`, before the destination is touched, so the effect stays `none`                                                                               |
| A read over its maximum                                        | `SIZE_LIMIT`, before the file is loaded                                                                                                                 |
| A request with no response                                     | `NETWORK`                                                                                                                                               |
| A request whose signal aborted                                 | `CANCELLED`, once the request is cancelled                                                                                                              |
| Any response, whatever its status                              | answered to the adapter, which decides what it means                                                                                                    |

## What Porter does not normalize

- Custom metadata and content types: the SDK keeps neither, so `custom` comes back empty and `contentType` is `null`. On iOS, `modified` is a whole number of seconds (according to the SDK's source).
- Keys are file names: two keys that differ only by case, or by Unicode normalization, name one file on a case-insensitive volume such as the iOS simulator's, and a write to one replaces the other. Keep keys case- and normalization-stable. A Mac's default volume, which backs the iOS simulator, was measured case- and normalization-insensitive; an iOS device's has not been checked.
- Replacing a file removes the old one before the new one moves in, since iOS will not move onto a file: a reader sees no file in the gap, and a crash between the two leaves no file at the key, never half of one. There is no `fsync`, so this holds for a killed process, not for a power loss. Staged copies in the cache folder survive a kill.
- A `file://` URI loses its scheme, as the SDK asks. A raw upload of a file whose path holds a character outside letters, digits and `/ . _ -`, or whose URI is not an absolute path such as `content://`, is copied natively into the cache folder and sent from the copy, then the copy is removed. According to the SDK's source, on iOS it parses a raw body's path as a URL again, and a path that then names no file goes out as an empty body that is answered like any other. A Foundation probe on macOS, not an iOS run, cut `Chapter #1.mp4` to `Chapter ` and decoded `a%20b.jpg` to `a b.jpg`. A plain path and a form part are sent from where they are, after one byte was copied into the cache folder and removed again: the SDK sends a file it cannot open as an empty body, on Android when scoped storage keeps it from the app and on iOS when it is locked with the device. A full device fails that copy in the same words, so the upload is refused only when another byte can be stored there. Where nothing can be stored Porter cannot tell, and sends the file unchecked. A range is sliced from the source into the cache folder in the same way, and a slice or copy that comes out missing or short of its range is refused.
- A range of a non-absolute URI, such as an Android `content://` one, is sliced from the URI itself. According to the SDK's source, `fs.slice` reads the source's size first when its start or end is 0, and Android resolves a `content://` URI to a path for that, which most providers cannot give. A `file://` URI is the portable kind.
- On Android the SDK declares a raw body's `Content-Length` from the stream's `available()`, an `int`, and its body writer swallows errors. A raw file of 2 GiB or more, or a stream that does not report its size, such as a pipe-backed content provider, can be declared with the wrong length, and Porter checks for neither (according to the SDK's source; not run). Copying a `content://` URI into the cache folder first, as above, gives a plain file whose length is exact below 2 GiB.
- According to the SDK's source, on iOS it reads a whole-file body, and every multipart file part, into native memory before it sends, and holds a multipart file part about three times; on Android it writes a multipart body to a cache file first, which needs free space equal to the file. Neither reaches JavaScript.
- Bytes and reads pass through JavaScript number arrays: `Array.from` over the bytes on write, and the SDK's array of signed numbers on read. There is no ceiling in the adapter. In a Node probe, `Array.from` over 10,000,000 bytes added 281 MiB of memory; Hermes was not measured. Write `bytes` sources of a few megabytes at most, send larger files as `uri` sources, and keep `size.maximum` of a read small.
- A multipart body's native progress counts its framing too. The transport reports the native count clamped to the file's size, with that size as the total, so a form's progress reads at most 100% and can read a little ahead of the file. A `content://` source that states no `size` reports the native count as it is, so a file within a few hundred bytes of its `size.maximum` can fail `SIZE_LIMIT`: pass the size the picker gave you.
- A response body arrives whole and is then cut to the adapter's maximum.
- A cancel that lands while the SDK builds an iOS request, which reads the whole file first, is lost: according to the SDK's source the task is registered only after that. Porter ends the transfer at the cancel, as `cancelled` with the effect `unknown`, and ignores the response; the upload may still go out. Android registers the call at once.
- Background uploads: requests use the SDK's default session, not an iOS background one.
- Redirects: the SDK follows them by default and Porter does not turn that off. In probes with macOS URLSession and OkHttp 4.9.2, a redirected `POST` became a `GET` with no body after a 301, 302 or 303, so a `2xx` from the page a redirect leads to would be accepted as an upload. Sign URLs that do not redirect.
- Resends on Android: version 1 sends an upload once. On a phone with 1.2.0, a `POST` and a `PUT` whose connection the server cut after it had read the body arrived one time each. With version 0.25 it is different: according to the source of 0.25.1, a failed request of any kind, including a read timeout after the whole body was sent, is sent again in full, because the SDK's interceptor proceeds with the request a second time after every failure. `create` over `blobUtilTransport` is therefore not supported on Android with version 0.25, where a stored file can come back refused by its own; an `upsert` is unaffected.
- iOS adds `Expect: 100-continue` to a multipart request; its effect on S3, Cloud Storage or R2 has not been checked.

## Tests

The storage and the transport run against an in-process fake modelled on the JavaScript, iOS and Android sources of react-native-blob-util 0.25.1, taking the stricter platform wherever the two differ, and the storage passes the shared conformance suite. The fake reads a raw body's path back through a URL parse, as iOS does, and a copy of an asset it cannot resolve as a success with no file. The transport passes the shared transport conformance suite, `testHttpTransport` from `@priemskiyyy/porter/testing`, with file URIs. The fake sends a request once, so the Android resend of version 0.25 is not modelled.

On 2026-12-30, both suites ran with react-native-blob-util 1.2.0 on an iPhone 12 Pro (iOS 18.3) and a Samsung Galaxy A14 (Android 15), as a Release build on React Native 0.88.2: the storage with bytes and with file URIs, 16 checks each, and the transport with file URIs, 11 checks, against an echo server on a computer. Where the notes above name the SDK's source, it is that of 0.25.1. Version 0.25 has not run on a device.

## License

MIT
