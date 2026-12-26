# Parcel on Solid

The Parcel inbox from the [React example](../react), rebuilt with `@priemskiyyy/porter-solid`. It uploads through the same Porter, over the same HTTP adapter, to the same simulated bucket and server, so an upload, a second create of a shared file, an upsert over it and a cancelled video settle exactly as they do in React. Nothing leaves your browser.

```sh
pnpm install
pnpm build
pnpm --filter example-solid dev
```

The packages are linked from the workspace, so build them first.

## How it uses the binding

`src/types/Register.d.ts` registers Parcel's Porter once, and `Application.tsx` publishes it with `<PorterProvider porter={props.runtime.porter}>`. Below it no component receives the Porter as a prop:

- each sample row reads it with `usePorter()`, an accessor, and calls `porter().storage("inbox").file(name).write` from its handler, in the mode the switch picked
- the transfer list reads `useTransfers()`, and each row reads its state with `useTransfer(() => props.transfer)`, so its progress, its status and its cancel button follow the transfer
- the latest transfer reads the same state and answers its three facts apart: the bytes were sent, the bucket stored them, Parcel confirmed them
- the header's badge and the queue bar read `useDiagnostics()`, so the badge says **Active** and the bar counts what runs and what waits
- `PorterDevtools` from `@priemskiyyy/porter-devtools/solid` mounts the panel for the provider's Porter, in the page's corner

<!-- snippet: fragment -->

```tsx
const transfer = porter()
  .storage("inbox")
  .file(sample.name)
  .write(source.blob(createSampleFile(sample)), {
    mode,
    validation: {
      size: { maximum: MAXIMUM_FILE_SIZE },
      contentTypes: ACCEPTED_CONTENT_TYPES,
    },
  });
```

The write returns its transfer synchronously and starts on a later turn, so the row hands it to the latest transfer at once. A create is signed with `If-None-Match`, so the bucket itself refuses a file it already holds: every byte was sent, nothing was stored, and the effect says `none`. Cancelling the video halfway stops the upload and claims no rollback: the effect says `unknown`, because bytes may have reached the bucket.

`main.tsx` creates Parcel once, outside Solid, with `createParcelRuntime` from `examples/shared`, and renders the application. The Porter configuration, the simulated bucket and server, the sample files, the wording of every status, effect and error and the Tailwind recipes come from `examples/shared`, so the components here are the only Solid-specific part. `src/primitives/useExternalStore.ts` reads the server's shared files, which are not Porter state, as an accessor.

## Tests

`pnpm vitest run --project example-solid` creates Parcel the way the page does, with a fresh runtime per test, and drives it through its buttons on fake timers: the opening state, an upload whose bytes are sent and stored before Parcel confirms it, a second create refused by the bucket, an upsert over a shared file, a cancelled video whose effect is unknown, a third upload waiting for a slot, and unmounting, which leaves the Porter and its running upload to the host. Run `pnpm --filter example-solid lint:typescript` to typecheck it.
