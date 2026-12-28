# Porter

**Typed file writes and uploads with honest transfer state, for TypeScript on the web and in React Native.**

Write a file through one small API. Configuration decides whether it goes to S3, Google Cloud Storage, Supabase Storage, Firebase Storage, AWS Amplify Storage, a tus server, your own backend, the device's file system or memory.

```ts
import { Porter, source } from "@priemskiyyy/porter";
import { http } from "@priemskiyyy/porter-http";
import { xhrTransport } from "@priemskiyyy/porter-xhr";

export const porter = new Porter({
  storages: {
    // Your backend signs each upload and confirms it once the bucket kept it.
    photos: http({
      transport: xhrTransport(),
      modes: ["create"],
      prepare: (intent, { signal }) => api.uploads.sign(intent, { signal }),
      complete: (receipt, { signal }) =>
        api.uploads.confirm(receipt, { signal }),
    }),
  },
  limits: { concurrency: 3 },
});

const transfer = porter
  .storage("photos")
  .scope("albums", "summer")
  .file(picked.name)
  .write(source.blob(picked), { mode: "create" });

transfer.state.subscribe(() => render(transfer.state.get()));
```

`file()` throws `INVALID_KEY` for a name that is empty, `.` or `..`, or holds `/`, `\`, a control character or an unpaired surrogate, and a picked file's name can. Build the key from something you control, such as an id, unless you have checked the name.

## Why not call the provider SDK directly

An upload call is easy. What surrounds it is where uploads go wrong, and that is what Porter owns:

- **Three facts, never one.** The bytes were sent, the provider committed them, your backend confirmed them. Every snapshot carries the progress and the effect on the destination, a finished write says who completed it, and a finished upload body is never reported as a saved file.
- **Retries that need evidence.** A failure is retried only when its code says a later attempt can get past it, and a write whose bytes may already have arrived is replayed only when it is an upsert. A `create` never races itself.
- **Cancellation without a rollback claim.** `cancel()` stops local work now. A cancelled transfer keeps the effect it reached, so "it may still have been saved" is an answer, not a guess.
- **Modes the provider enforces.** An adapter lists `create` only when its provider refuses an existing file itself. Porter never checks first and then writes.
- **Types that follow the adapter.** Storage names, the methods a file has and the sources and modes a write takes come from the adapter: an upload-only storage has no `bytes()`, and a browser transport takes no React Native file URI.
- **No lock-in, no bundling.** Adapters import no provider SDK. You pass in the one your app already set up.

Porter normalizes a transfer's lifecycle and what it did to the destination. It does not do authentication, authorization, image processing or background uploads that outlive the app.

## Packages

| Package                                                                                  | What it is                                                        |
| ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| [`@priemskiyyy/porter`](packages/core)                                                   | The runtime, the mock storage, the test clock and the adapter kit |
| [`@priemskiyyy/porter-react`](packages/react)                                            | Provider and hooks for transfers and diagnostics                  |
| [`@priemskiyyy/porter-vue`](packages/vue)                                                | The same for Vue                                                  |
| [`@priemskiyyy/porter-solid`](packages/solid)                                            | The same for Solid                                                |
| [`@priemskiyyy/porter-svelte`](packages/svelte)                                          | The same for Svelte 5                                             |
| [`@priemskiyyy/porter-devtools`](packages/devtools)                                      | In-page inspector, with a wrapper for each binding                |
| [`@priemskiyyy/porter-http`](packages/adapters/http)                                     | Your own backend: presigned raw or multipart uploads, confirmed   |
| [`@priemskiyyy/porter-xhr`](packages/adapters/xhr)                                       | The browser transport, with upload progress                       |
| [`@priemskiyyy/porter-s3`](packages/adapters/s3)                                         | S3 and compatible stores, single and multipart, presigned         |
| [`@priemskiyyy/porter-gcs`](packages/adapters/gcs)                                       | Resumable uploads to Google Cloud Storage, through your backend   |
| [`@priemskiyyy/porter-supabase`](packages/adapters/supabase)                             | Supabase Storage                                                  |
| [`@priemskiyyy/porter-firebase`](packages/adapters/firebase)                             | Firebase Storage, browser                                         |
| [`@priemskiyyy/porter-firebase-react-native`](packages/adapters/firebase-react-native)   | Firebase Storage, React Native Firebase                           |
| [`@priemskiyyy/porter-amplify`](packages/adapters/amplify)                               | AWS Amplify Storage, browser and React Native                     |
| [`@priemskiyyy/porter-tus`](packages/adapters/tus)                                       | Resumable uploads to any tus server                               |
| [`@priemskiyyy/porter-expo`](packages/adapters/expo)                                     | Expo's file system, and a transport that streams a file URI       |
| [`@priemskiyyy/porter-react-native-blob-util`](packages/adapters/react-native-blob-util) | The same for bare React Native, over react-native-blob-util       |
| [`@priemskiyyy/porter-opfs`](packages/adapters/opfs)                                     | A durable browser storage over the origin private file system     |
| [`@priemskiyyy/porter-memory`](packages/adapters/memory)                                 | A bounded in-memory storage, for drafts and tests                 |

Every package is ESM only, side-effect free and typed. The core has no dependencies.

## Documentation

- [Getting started](docs/getting-started.md), the [mental model](docs/mental-model.md), [keys and sources](docs/keys-and-sources.md)
- [Transfers](docs/transfers.md), [retries and cancellation](docs/retries-and-cancellation.md), [reads](docs/reads.md), [errors](docs/errors.md)
- [Choose an adapter](docs/adapters.md) and [writing an adapter](docs/writing-an-adapter.md)
- [React](docs/react.md), [Vue](docs/vue.md), [Solid](docs/solid.md), [Svelte](docs/svelte.md), [React Native and Expo](docs/react-native.md), [server rendering](docs/server-rendering.md)
- [Security](docs/security.md), [diagnostics](docs/diagnostics.md), [devtools](docs/devtools.md), [testing](docs/testing.md) and the [architecture](docs/internals/architecture.md)

[Parcel](docs/examples.md), a runnable file-sharing inbox in React, Vue, Solid, Svelte and Expo, breaks its storage on purpose so every state shows, and needs no provider account.

## Status

The API may still change between minor versions.

The adapters are tested against fakes modelled on named SDK versions and typechecked against the real SDKs. S3, Cloud Storage, tus and HTTP also run against real open-source servers in Docker, Cloud Storage with files of one chunk only, and the Expo adapter runs on the iOS simulator and ran on an iPhone and an Android phone; none has run against a provider's hosted backend. The [verification matrix](docs/verification.md) says exactly what has been exercised and what has not.

## Development

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm check:release
```

`pnpm check` builds every package, then runs the TypeScript, ESLint and Prettier checks, the lint-rule probes and the unit tests. `pnpm check:release` adds the documentation checks, installs the packed tarballs into a clean consumer, builds the examples and runs the mutation tests. See [CONTRIBUTING.md](CONTRIBUTING.md) for the layout and the code rules, [SUPPORT.md](SUPPORT.md) for what a bug report needs, and [RELEASING.md](RELEASING.md) for publication.

## License

[MIT](LICENSE)
