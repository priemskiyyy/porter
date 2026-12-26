---
description: "Install Porter, name a storage over an adapter, write a first file, render its progress and read its outcome."
---

# Getting started

## Install

```sh
pnpm add @priemskiyyy/porter @priemskiyyy/porter-http @priemskiyyy/porter-xhr
```

The core, `@priemskiyyy/porter`, has no dependencies. It needs TypeScript 5.7 or later, because its byte types are `Uint8Array<ArrayBuffer>`, with the `dom` lib (or `@types/node`, or React Native's globals) for `AbortSignal` and `Blob`. The packages are ESM only. Each storage comes from an adapter; this page uses the HTTP adapter over XHR, the one browser API that reports upload progress. For an Expo app, see [React Native and Expo](react-native.md).

## Name a storage

A Porter owns named storages. Your backend signs each request, so no credential reaches the client:

```ts
import { Porter } from "@priemskiyyy/porter";
import { http } from "@priemskiyyy/porter-http";
import { xhrTransport } from "@priemskiyyy/porter-xhr";

export const porter = new Porter({
  storages: {
    photos: http({
      transport: xhrTransport(),
      modes: ["create"],
      prepare: (intent, { signal }) => api.uploads.sign(intent, { signal }),
      complete: (receipt, { signal }) =>
        api.uploads.confirm(receipt, { signal }),
    }),
  },
});
```

`modes` lists what your backend enforces. List `create` only if it signs requests the provider refuses when the file exists, such as S3's `If-None-Match: *`.

## Write a file

```ts
import { source } from "@priemskiyyy/porter";

const transfer = porter
  .storage("photos")
  .scope("albums", "summer")
  .file(picked.name)
  .write(source.blob(picked), {
    mode: "create",
    validation: { size: { maximum: 20_000_000 }, contentTypes: ["image/*"] },
  });
```

`file()` throws `INVALID_KEY` for a name that is empty, `.` or `..`, or holds `/`, `\`, a control character or an unpaired surrogate, and a picked file's name can. Build the key from something you control, such as an id, unless you have checked the name.

`write()` returns at once and starts on a later turn. Subscribe to its state to render it:

```ts
const stop = transfer.state.subscribe(() => {
  const state = transfer.state.get();

  if (state.status === "running") {
    render(
      `${state.stage}: ${state.progress.transferred} of ${state.progress.total ?? "?"} bytes`,
    );
  }
});
```

## Read the outcome

`transfer.result` resolves once, with the terminal state, and never rejects:

```ts
const outcome = await transfer.result;

if (outcome.status === "succeeded") {
  render(
    `Saved as ${outcome.result.key}, confirmed by ${outcome.result.completion}`,
  );
}

if (outcome.status === "failed" && outcome.error.code === "ALREADY_EXISTS") {
  render("A file with that name is already there.");
}
```

A failed or cancelled transfer keeps its `effect`: `unknown` means the file may still have been saved.

## Next

- [Transfers and effects](transfers.md) covers every state.
- [Retries and cancellation](retries-and-cancellation.md) covers what is retried and what cancelling does.
- [React](react.md), [Vue](vue.md), [Solid](solid.md) and [Svelte](svelte.md) bind transfers to components.
