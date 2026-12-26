# Parcel on Vue

The studio's inbox from the [React example](../react), rebuilt with [`@priemskiyyy/porter-vue`](../../packages/vue). It runs on the same Porter, the same HTTP adapter and the same simulated bucket and server from `examples/shared`, so a create over a file the inbox already has is refused by the bucket itself, a cancelled upload says the file may be in the bucket, and a file is shared only once Parcel's server confirms it, exactly as in React. Nothing leaves your browser.

```sh
pnpm install
pnpm build
pnpm --filter example-vue dev
```

The packages are linked from the workspace, so build them first.

`src/types/Register.d.ts` registers Parcel's Porter once, and `Application.vue` publishes it with `PorterProvider`. From there no component receives the Porter as a prop:

```vue
<script setup lang="ts">
import { source } from "@priemskiyyy/porter";
import type { Transfer } from "@priemskiyyy/porter";
import { usePorter, useTransfer } from "@priemskiyyy/porter-vue";
import { shallowRef } from "vue";

const props = defineProps<{ file: File }>();

const porter = usePorter();
const transfer = shallowRef<Transfer | null>(null);
const state = useTransfer(transfer);

const handleUploadClick = () => {
  transfer.value = porter.value
    .storage("inbox")
    .file(props.file.name)
    .write(source.blob(props.file), { mode: "create" });
};
</script>

<template>
  <button type="button" @click="handleUploadClick">Upload</button>
  <p v-if="state !== null">{{ state.status }}</p>
</template>
```

Each row of the inbox reads its transfer with `useTransfer(() => props.transfer)`, the latest transfer is the last of `useTransfers()`, and the header's badge and the queue bar read `useDiagnostics()`. The shared files are Parcel's server's own list, which Porter does not report.

| File                                  | Role                                                                                                       |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `src/main.ts`                         | Creates Parcel once with the shared `createParcelRuntime`, outside Vue, and mounts it.                     |
| `src/Application.vue`                 | The provider, the inbox, the latest transfer and `PorterDevtools` from `@priemskiyyy/porter-devtools/vue`. |
| `src/components/Parcel/`              | The product: the write mode, the sample files, every transfer with cancel, the shared files.               |
| `src/components/Transfer/`            | The latest transfer: bytes sent, stored by the bucket and confirmed by Parcel, apart.                      |
| `src/composables/useExternalStore.ts` | Reads the server's shared files into a ref.                                                                |
| `src/Application.test.ts`             | The flows driven through the buttons, with a fresh runtime and fake timers per test.                       |

The domain, the Porter configuration, the words and the Tailwind recipes come from `examples/shared`, so the markup is the only Vue-specific part. The React example alone has the tour: every transfer, the storages, the lab that breaks the bucket and the timeline.

## Tests

`pnpm vitest run --project example-vue` runs the example's tests in jsdom against the built packages, moving the simulated network with fake timers.
