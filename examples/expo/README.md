# Parcel on Expo

Parcel as a React Native app. Unlike the web examples, nothing here is simulated: you pick a real document, Porter saves it into the app's own files, and its uploads travel over the network to the fixture server in `examples/server`, the way a mobile client sends files through your API.

```sh
pnpm build
pnpm --filter example-server dev
cp examples/expo/.env.example examples/expo/.env
pnpm --filter example-expo dev
```

The fixture server listens on `127.0.0.1:4400` and signs URLs that start at the origin it was told (see [its README](../server/README.md)). The iOS simulator reaches it at `127.0.0.1`, which is the default of `EXPO_PUBLIC_PARCEL_URL`. The Android emulator reaches your computer at `10.0.2.2`, so set `EXPO_PUBLIC_PARCEL_URL` in `.env` to `http://10.0.2.2:4400` and start the server with `PUBLIC_ORIGIN=http://10.0.2.2:4400`. On a physical device, use your computer's LAN address in both, such as `http://192.168.1.20:4400`, and start the server with `LISTEN_HOST=0.0.0.0`; `localhost` on the phone is the phone.

A LAN address is a plain `http://` URL. Expo Go and a development build that allows cleartext traffic can reach it; a build that does not, refuses it under the platform's rules for cleartext traffic (App Transport Security on iOS, the cleartext setting on Android), so allow it for development in the app's native configuration or serve the fixture server over HTTPS. Nothing in this repository has run this app on a device or in a build other than Expo Go.

How it fits together:

- `src/storage/porter.ts` declares the one Porter. `drafts` is `expoFileSystem` from `@priemskiyyy/porter-expo`, over the `drafts` folder of the app's documents. `inbox` is `http` from `@priemskiyyy/porter-http` with `expoTransport`, which streams a file URI from disk through Expo's upload task. Its `prepare` posts the upload intent to `/uploads/sign` and its `complete` posts the key and the ETag to `/uploads/confirm`.
- `src/utils/requestParcel.ts` parses every answer of the server with zod at the boundary and turns every failure into a `PorterError`: no answer within 15 seconds is `NETWORK` and a 5xx is `UNAVAILABLE`, which Porter retries, a cancelled write is `CANCELLED`, and anything else is `PROVIDER`, which it does not retry.
- `src/types/Register.d.ts` registers that instance, so `usePorter()`, `useTransfer()` and `useTransfers()` are typed without a generic, and `index.tsx` wraps the app in `PorterProvider`.
- `src/Application.tsx` saves the picked document as a draft with `mode: "upsert"`, the only mode a filesystem move can enforce, and uploads a draft or the picked file to the inbox in the mode you choose. Both writes are `source.uri(...)`: the bytes never enter JavaScript. Porter has no list operation, so the drafts list reads the drafts folder through `expo-file-system` itself.
- The header shows Porter's state from `useDiagnostics()`. Latest transfer shows the newest upload's three facts, answered separately by `getTransferFacts`: the bytes were sent, the bucket stored them, and Parcel confirmed them. An unknown effect answers stored with maybe, never no. The transfers list and the latest transfer show uploads to the inbox only: a draft save is a write too, and its answer is the drafts list.
- A picked document can be named anything, so `src/utils/getKeyName.ts` replaces the separators a key segment refuses before the name becomes a key.
- Shared files is `GET /files`, refreshed after every upload Parcel confirmed. Refreshes can overlap, so only the newest request sets the list.

Create asks the server to refuse a name the inbox already has, and upsert replaces it; the inbox lists `create` because the server enforces it. The web export bundles the app, but `expo-file-system` has no web implementation, so drafts and uploads need iOS or Android.

`pnpm check` typechecks the app, and `pnpm --filter example-expo build` and `build:native` bundle it for web, iOS and Android. Nothing in this repository runs it on a device.
