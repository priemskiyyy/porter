---
description: "Porter is typed file writes and uploads with honest transfer state, for the web and React Native: one queue, safe retries, cancellation that never claims a rollback, and adapters for S3, Supabase, Firebase, tus, Expo and your own backend."
---

# What Porter is

Porter is a file-transfer library for TypeScript applications on the web and in React Native. You name your storages once, each over an adapter, and every write returns a transfer at once: a handle whose state you can render, cancel and await, and that settles exactly once with an answer that says what actually happened to the destination.

```ts
import { Porter, source } from "@priemskiyyy/porter";
import { http } from "@priemskiyyy/porter-http";
import { xhrTransport } from "@priemskiyyy/porter-xhr";

export const porter = new Porter({
  storages: {
    photos: http({
      transport: xhrTransport(),
      modes: ["create"],
      prepare: (intent, { signal }) => api.uploads.sign(intent, { signal }),
    }),
  },
});

const transfer = porter
  .storage("photos")
  .file(picked.name)
  .write(source.blob(picked), { mode: "create" });
const outcome = await transfer.result;
```

## Why not call the SDK directly

Sending a file is one call. What surrounds it is where uploads go wrong:

- **Three facts, never one.** The bytes were sent, the provider committed them, your backend confirmed them: each is its own state, and none is reported as another.
- **Honest effects.** Every snapshot says whether the destination may have changed. A cancelled upload whose bytes may have arrived says so, instead of pretending nothing happened.
- **Retries that are safe.** Only a failure a later attempt can get past is retried, and bytes that may have arrived are replayed only by an upsert. An attempt after a commit only confirms.
- **One queue.** A concurrency limit, a bounded queue, and a deadline that covers the queue and every retry.
- **Types that match the provider.** A browser storage takes no React Native file URI, an upload-only storage has no `read`, and a provider that cannot refuse an overwrite offers no `create`.
- **No lock-in.** Adapters import no SDK. You pass the client, the module or the backend callbacks you already have.

## What Porter is not

Porter does not authenticate, authorize, resize, transcode or scan files, and it does not run uploads in the background after your app is suspended. Your backend signs requests, your provider's rules decide who may write, and your application decides what to do with the answer.

## Where to go next

- [Getting started](getting-started.md) writes a first file.
- [The model](mental-model.md) explains storages, transfers and effects.
- [Choose an adapter](adapters.md) compares the providers.
- [The Parcel demo](examples.md) shows every state, in the browser.
