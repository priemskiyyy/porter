# Example applications

Every example is the same product: Parcel, a file-sharing inbox for a small studio. You drop a file, Porter uploads it, and the page shows three facts apart: the bytes were sent, the bucket kept them, Parcel confirmed them. A lab breaks the upload on purpose: the connection drops halfway, the bucket keeps the file and the answer is lost, the signature expires, the bucket rate-limits or fills up, the confirmation fails.

Run `pnpm build` from the repository root first. The examples import the built public packages.

| Example          | Run                                | What it shows                                                                                                            |
| ---------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| [React](react)   | `pnpm --filter example-react dev`  | The full tour: the inbox, the latest transfer, every transfer, the storages, the lab beside the network log, a timeline. |
| [Vue](vue)       | `pnpm --filter example-vue dev`    | Parcel with `PorterProvider` and composables.                                                                            |
| [Solid](solid)   | `pnpm --filter example-solid dev`  | Parcel with `PorterProvider` and accessors.                                                                              |
| [Svelte](svelte) | `pnpm --filter example-svelte dev` | Parcel with `PorterProvider` and utilities read through `current`.                                                       |
| [Expo](expo)     | `pnpm --filter example-expo dev`   | A React Native Parcel that keeps drafts on the device and uploads real files over HTTP to the fixture server.            |

Each web example creates its Porter outside the framework and publishes it with the binding's provider. The Vue, Solid and Svelte examples show the inbox beside the latest transfer and mount the devtools through their binding's wrapper. The React example adds everything else the page can show.

## Shared code

`examples/shared` is the `example-shared` workspace package:

- `runtime/` creates one Parcel: its Porter over the real `http` and `memory` adapters, the simulated bucket and server they talk to, the lab and the network log.
- `backend/` holds the simulated S3-like bucket, which checks the signature, the room left and `If-None-Match` as a real one does, and the Parcel server, which signs every attempt and confirms only the version the bucket reported.
- `lab/` holds the faults the lab arms, and `parcel/` the sample files and limits.
- `formatting/` holds every word and number the pages show, and `ui/` the Tailwind theme, the class recipes and the Phosphor icons that the Vue, Solid and Svelte examples draw as CSS masks.

The web examples run everything inside the page, so they need no provider account and send nothing over the network.

## Fixture server

`pnpm dev:server` builds and starts `examples/server` on port 4400: the same sign, upload and confirm flow over real HTTP, for the Expo app. It validates every body with Zod, and listens on `127.0.0.1` only unless you set `LISTEN_HOST` and `PUBLIC_ORIGIN` (see its README). The permissive CORS is there for local development only.

## Tests

`pnpm vitest run --project example-react` and the matching `example-shared`, `example-vue`, `example-solid`, `example-svelte` and `example-server` projects run the unit tests, which `pnpm test:unit` includes. `pnpm test:examples` builds the four web examples and drives them in Chromium with Playwright at phone and desktop widths. The Expo app is typechecked by `pnpm lint:typescript` and bundled for the web by `pnpm check:release`. Its own `build:native` bundles it for iOS and Android; nothing here runs it on a device.
