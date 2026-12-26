# Parcel on Svelte

Parcel from the [React example](../react), rebuilt with `@priemskiyyy/porter-svelte` and Svelte 5 runes. It runs on the same Porter, over the same simulated bucket and Parcel server, so an upload is signed, sent, stored and confirmed exactly as it is in React.

```sh
pnpm build
pnpm --filter example-svelte dev
```

`src/types/Register.d.ts` registers Parcel's Porter once, and `Application.svelte` publishes it with `PorterProvider`. From there every component reads it with `usePorter()`, and writes to the storages and with the modes the Porter declared:

```svelte
<script lang="ts">
  import { source } from "@priemskiyyy/porter";
  import { usePorter } from "@priemskiyyy/porter-svelte";

  const porter = usePorter();

  const handleUploadPress = (picked: File) => {
    porter.current
      .storage("inbox")
      .file(picked.name)
      .write(source.blob(picked), { mode: "create" });
  };
</script>
```

Each upload in the inbox follows its transfer with `useTransfer(() => transfer)`, and cancelling it calls `transfer.cancel()`. The inbox and the latest transfer read the list with `useTransfers()`, and the header's badge and the queue under the inbox read `useDiagnostics()`. The latest transfer answers three facts separately, with `getTransferFacts`: the bytes were sent, the bucket stored them, Parcel confirmed them. A cancelled upload says the file may be in the bucket rather than claiming it was taken back.

`main.ts` creates Parcel once, outside Svelte, with `createParcelRuntime` from `examples/shared`, and mounts the application. The Porter, the bucket and the server, the words, the Tailwind recipes and the icons all come from `examples/shared`, so the markup here is the only Svelte-specific part. The files Parcel's server shared are an external store, read through `current` with `createSubscriber` in `src/utilities/useExternalStore.ts`. `src/components/Devtools/Devtools.svelte` mounts the devtools panel with `createDevtools()` from `@priemskiyyy/porter-devtools/svelte`.

## Tests

`pnpm vitest run --project example-svelte` mounts the application the way the page does, with a fresh runtime per test and fake timers: the bucket's commit and Parcel's confirmation arrive as two facts, a cancelled upload says the file may be in the bucket, a second create of a shared file is refused by the bucket while an upsert replaces it, and unmounting leaves the Porter and its uploads running. Run `pnpm --filter example-svelte lint:typescript` to typecheck it.
