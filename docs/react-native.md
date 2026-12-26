---
description: "Porter in an Expo or React Native app: local files with expo-file-system or react-native-blob-util, native uploads that stream file URIs, React Native Firebase, and the Hermes gaps Porter already covers."
---

# React Native and Expo

## Upload a picked file

A picker hands you a file URI. `expoTransport` streams it from disk through Expo's native upload task, so a large video never enters JavaScript memory:

```ts
import { Porter, source } from "@priemskiyyy/porter";
import { expoTransport } from "@priemskiyyy/porter-expo";
import { http } from "@priemskiyyy/porter-http";
import * as FileSystem from "expo-file-system";

export const porter = new Porter({
  storages: {
    photos: http({
      transport: expoTransport({ sdk: FileSystem }),
      modes: ["create"],
      prepare: (intent, { signal }) => api.uploads.sign(intent, { signal }),
    }),
  },
});

const transfer = porter
  .storage("photos")
  .file(asset.name)
  .write(
    source.uri(asset.uri, {
      name: asset.name,
      contentType: asset.mimeType,
      size: asset.size,
    }),
    { mode: "create" },
  );
```

`file()` throws `INVALID_KEY` for a name that is empty, `.` or `..`, or holds `/`, `\`, a control character or an unpaired surrogate, and a content provider's display name can. Build the key from something you control, such as an id, unless you have checked the name.

The same transport sends S3 multipart parts, staging one part at a time in the cache folder.

## Keep files on the device

`expoFileSystem` is a storage over one folder of the app's document directory, with every operation. A write stages its bytes and moves them into place, so a crash never leaves half a file:

```ts
import { Porter, source } from "@priemskiyyy/porter";
import { expoFileSystem } from "@priemskiyyy/porter-expo";
import * as FileSystem from "expo-file-system";

const device = new Porter({
  storages: {
    drafts: expoFileSystem({ sdk: FileSystem, directory: "drafts" }),
  },
});

await device
  .storage("drafts")
  .file("note.txt")
  .write(source.bytes(new TextEncoder().encode("Hello")), { mode: "upsert" })
  .result;
```

## Without Expo

A bare React Native app gets the same two pieces from [react-native-blob-util](adapters/react-native-blob-util.md): `blobUtilTransport` streams a file URI as a raw or multipart upload through the SDK's native request, and `blobUtilFileSystem` is a storage over one folder of the document directory.

```ts
import { Porter, source } from "@priemskiyyy/porter";
import { http } from "@priemskiyyy/porter-http";
import {
  blobUtilFileSystem,
  blobUtilTransport,
} from "@priemskiyyy/porter-react-native-blob-util";
import ReactNativeBlobUtil from "react-native-blob-util";

export const bare = new Porter({
  storages: {
    photos: http({
      transport: blobUtilTransport({ sdk: ReactNativeBlobUtil }),
      modes: ["create"],
      prepare: (intent, { signal }) => api.uploads.sign(intent, { signal }),
    }),
    drafts: blobUtilFileSystem({
      sdk: ReactNativeBlobUtil,
      directory: "drafts",
    }),
  },
});

const upload = bare
  .storage("photos")
  .file(asset.name)
  .write(
    source.uri(asset.uri, {
      name: asset.name,
      contentType: asset.mimeType,
      size: asset.size,
    }),
    { mode: "create" },
  );
```

The classic `react-native-fs` has had no release since 2022, so Porter has no adapter for it.

## Testing with Jest

The packages are ESM only, and Jest does not transform `node_modules` by default, so importing one fails with "Cannot use import statement outside a module". Add the Porter packages to the patterns Jest does transform, and configure Babel for the whole project in `babel.config.js`: a `.babelrc` does not apply to files inside `node_modules`.

```js
// jest.config.js
module.exports = {
  preset: "react-native",
  transformIgnorePatterns: [
    "node_modules/(?!((jest-)?react-native|@react-native(-community)?|@priemskiyyy)/)",
  ],
};
```

The mechanism was checked with plain Jest 29 and 30 under Node and a project-wide Babel config. The `react-native` and `jest-expo` presets were not run, so extend the preset's own pattern the same way and check it in your project. Every package's `exports` names `types`, then `import`, then `default` on the same file, so Jest and Metro resolve it. To test code that uses Porter without a provider, use `createMockStorage()` and `createTestClock()` from [testing](testing.md).

## React Native Firebase

In a native Firebase app, [React Native Firebase](adapters/firebase-react-native.md) uploads with `putFile`, which reads the file natively too.

## Hermes

Porter runs on Hermes without polyfills. It never calls `AbortSignal.throwIfAborted()` or reads `signal.reason`, uses no `structuredClone` or `crypto`, and decodes `text()` without `TextDecoder` when Hermes has none. The React binding works in React Native unchanged.

## Suspension

Porter owns a transfer only while JavaScript runs. When the app is suspended the operating system may stop an upload, and the transfer then fails or times out with the effect it reached. `expoTransport` uploads in a foreground session, so on iOS a suspended app's upload stops, and the transfer ends with the effect it reached, which an `upsert` retries once the app runs again. expo-file-system's default background session would go on while suspended, but iOS resends in it a request whose connection closed unanswered, a `POST` included, which would let a `create` be refused by its own file. On Android, expo-file-system ignores `sessionType` and keeps OkHttp's default retry, so a request whose connection dropped unanswered may be sent again to another address of the host. react-native-blob-util 0.25.1 sends every failed request again in full, so `create` over `blobUtilTransport` is not supported on Android. Neither has run on Android. Background transfers that Porter tracks while the app is suspended are not part of Porter.

`xhrTransport` sends raw bodies in React Native, and refuses a form with `UNSUPPORTED` before any request: React Native's `FormData` sends a file part built in JavaScript empty. Send a form through `expoTransport`, which stages the file under the name your backend signed.
