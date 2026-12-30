# @priemskiyyy/porter-firebase-react-native

Firebase Storage for Porter on iOS and Android, over the React Native Firebase storage module your app already set up. A file URI is uploaded by the SDK's native `putFile`, streamed from disk and never loaded into JavaScript memory, with progress, cancellation and metadata; `stat`, `remove` and download URLs come with it. Porter never imports, initializes or configures the SDK.

## Installation

```sh
pnpm add @priemskiyyy/porter @priemskiyyy/porter-firebase-react-native @react-native-firebase/app @react-native-firebase/storage
```

The adapter supports `@react-native-firebase/storage` 26 and 27, and is typed against 27.2.0. Set Firebase up in the app as its documentation says.

## Create a storage

```ts
import { Porter, source } from "@priemskiyyy/porter";
import { firebaseReactNative } from "@priemskiyyy/porter-firebase-react-native";
import * as FirebaseStorage from "@react-native-firebase/storage";

const porter = new Porter({
  storages: {
    photos: firebaseReactNative({
      sdk: FirebaseStorage,
      storage: FirebaseStorage.getStorage(),
    }),
  },
});

const transfer = porter
  .storage("photos")
  .scope("albums", "summer")
  .file("cat.jpg")
  .write(source.uri(asset.uri, { contentType: asset.mimeType }), {
    mode: "upsert",
  });
```

Version 26 has only the modular API: there is no `storage()` default export, and its `FirebaseStorage` type declares no `ref`. So the adapter takes the module's functions and the instance they act on, both typed structurally.

## Options

| Option    | Type                                  | What it is                                                                                                                                                                                     |
| --------- | ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sdk`     | `FirebaseStorageModuleLike<TStorage>` | The module, `import * as FirebaseStorage from "@react-native-firebase/storage"`. Only `ref`, `putFile`, `uploadBytesResumable`, `getMetadata`, `getDownloadURL` and `deleteObject` are called. |
| `storage` | `TStorage`                            | `getStorage()`, or `getStorage(app, "gs://bucket")` for another app or bucket. It is handed back, with its own type, as `native`.                                                              |

## Capabilities

| Capability | What the adapter does                                                                                                                                                                                                                                                                                  |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Sources    | `uri` through `putFile`: `file://` paths, Android `content://` URIs (each `%` escaped as `%25`, see below) and iOS `ph://` assets, read natively. `bytes` through `uploadBytesResumable`, which base64-encodes them in JavaScript and sends the string over the bridge, so keep it for small payloads. |
| Modes      | `upsert` only. The client SDK always overwrites; Security Rules can refuse an existing object, but the adapter cannot see them, so `create` is not offered.                                                                                                                                            |
| Operations | `write`, `stat` (`getMetadata`), `remove` (`deleteObject`) and `access` (`getDownloadURL`). No read: `getBytes` and `getBlob` throw "not implemented" in React Native Firebase, and `writeToFile` downloads to a device file, which is not Porter's bounded `bytes()`.                                 |
| Progress   | Yes, from every `state_changed` event. A total Android does not know yet is reported as `null`.                                                                                                                                                                                                        |
| Platforms  | iOS and Android. Not the web, where React Native Firebase's `putFile` throws; use `@priemskiyyy/porter-firebase` there.                                                                                                                                                                                |

## How a failure is mapped

| SDK code                                                                                                                   | Porter code                                                          | Effect of a write   |
| -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- | ------------------- |
| `storage/object-not-found`                                                                                                 | `NOT_FOUND`, which `stat`, `remove` and `access` answer as `missing` | not a write failure |
| `storage/unauthorized`, `storage/unauthenticated`                                                                          | `UNAUTHORIZED`                                                       | `none`              |
| `storage/quota-exceeded`                                                                                                   | `QUOTA_EXCEEDED`                                                     | `none`              |
| `storage/file-not-found`, `storage/invalid-device-file-path`, `storage/asset-library-removed`, `storage/ios-asset-failure` | `SOURCE_UNREADABLE`                                                  | `none`              |
| `storage/retry-limit-exceeded`                                                                                             | `NETWORK`                                                            | `unknown`           |
| `storage/cancelled`                                                                                                        | `CANCELLED`                                                          | `unknown`           |
| A key the SDK would read as a URL, before any call                                                                         | `UNSUPPORTED`                                                        | `none`              |
| Anything else, such as `storage/unknown`, `storage/bucket-not-found` or `storage/non-matching-checksum`                    | `PROVIDER`                                                           | `unknown`           |

The SDK's error stays as the `cause`, and the message is Porter's own. The SDK retries within its `maxUploadRetryTime` before it answers `retry-limit-exceeded`; Porter may then send the same bytes to the same key once more, since an upsert of the same bytes cannot leave the object worse.

## What Porter does not normalize

- On iOS, `putFile` sets the content type from the local file's extension and replaces `metadata.contentType`; Android keeps the one you pass. The result's metadata is what the server stored, so it shows which one won.
- The SDK's own retry limits (`setMaxUploadRetryTime`, `setMaxOperationRetryTime`) run inside one attempt; set them on the SDK.
- The SDK drops a cancel that reaches it before its native task registered, and `cancel()` answers `false`. The adapter sends it again on the next event, and every 100 ms, up to 50 times, when no event comes, as while the device is offline. A small file can still finish first: the transfer still ends `cancelled` with effect `unknown`, so ask `stat()` when it matters.
- **An Android `content://` URI is passed with each `%` written as `%25`.** The SDK's `putFile` decodes any path that holds a `%`, whatever its scheme, so a document id such as `primary%3ADownload%2Ffile.pdf` would reach native as `primary:Download/file.pdf`, which is another document. The escape makes the SDK's single decode give back the URI you passed. A `file://` URI is left alone, since its decoding is what `putFile` is for. According to the SDK's source; not run on a device.
- **A key is the object path, unchanged, or the operation is refused.** The SDK decodes a key to test whether it is a URL. A key with a `%` that is not followed by two hex digits makes it throw, and the operation fails with `PROVIDER`. A key that decodes to a URL, such as `http%3A%2F%2Fhost%2Fv0%2Fb%2Fother-bucket%2Fo%2Fsecret.txt`, would be read as an object of another bucket, so when the reference the SDK answers is not the key, the operation fails with `UNSUPPORTED` before any call. What the native SDK does with a `%` in a plain key was not run on a device.
- On iOS, the SDK's metadata leaves out the size of an empty object, according to firebase-ios-sdk 12.18.0's source, and the adapter reports 0.
- The `bytes` path (base64 over the bridge, an empty write included) ran only against the fake, never on a device or through the conformance suite, which builds `uri` sources.
- The `UNAUTHORIZED` and quota rows say effect `none`, but the native SDKs' handling of a refused request after the last chunk was stored was not checked; the web adapter documents that case. iOS `storage/invalid-device-file-path` is recognized by an English message, according to the SDK's source, and Android `storage/file-not-found` by a substring of a cause message, so other locales may arrive as `storage/unknown`, which is `PROVIDER` with effect `unknown`.
- Progress may not reach the total: on Android the success event, the progress events and the promise resolve on separate channels, according to the SDK's source, so a last progress event can arrive after the write has succeeded and is dropped.
- A download URL carries a token and works until the token is revoked, so `expires` is `null` and `release` does nothing.
- Security Rules may enforce more than the adapter declares, such as a size limit or create-only paths. A refusal arrives as `UNAUTHORIZED` with effect `none`.

## Tests

- Ran: the unit tests against an in-process fake modelled on `@react-native-firebase/storage` 26.4.0 (lazy task start, the `state_changed` observer, the unhandled task promise, a dropped early cancel, `ref()`'s reading of a key as a URL, `putFile`'s decoding of a path, the native error codes and both platforms' metadata shapes); the shared conformance suite, without the checks that need a read, which do not apply; and typecheck contracts against the types of 27.2.0.
- Not run: no device, simulator, emulator or real bucket. The iOS content type override and the dropped early cancel are read from the SDK's native source, and the unknown Android total from the Firebase Android documentation, not observed.

## License

MIT
