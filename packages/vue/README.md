# @priemskiyyy/porter-vue

Vue composables for Porter. The binding holds no logic: a provider component that publishes one Porter, and composables that expose its observables as refs. Observing starts on mount, so a server render reads empty values and subscribes to nothing.

## Installation

```sh
pnpm add @priemskiyyy/porter @priemskiyyy/porter-vue
```

## Use it

```ts
import { Porter } from "@priemskiyyy/porter";
import { memory } from "@priemskiyyy/porter-memory";
import { PorterProvider, useTransfers } from "@priemskiyyy/porter-vue";
import { defineComponent, h } from "vue";

export const porter = new Porter({ storages: { photos: memory() } });

declare module "@priemskiyyy/porter-vue" {
  interface Register {
    porter: typeof porter;
  }
}

const Queue = defineComponent(() => {
  const transfers = useTransfers();

  return () => h("p", `${transfers.value.length} uploads`);
});

export const Application = defineComponent(
  () => () => h(PorterProvider, { porter }, () => h(Queue)),
);
```

## API

| Export             | What it does                                                                      |
| ------------------ | --------------------------------------------------------------------------------- |
| `PorterProvider`   | Publishes one Porter; mounting starts nothing and unmounting cancels nothing      |
| `usePorter()`      | The provider's Porter as a ref; throws `INVALID_CONFIGURATION` outside a provider |
| `useTransfer(t)`   | The state of the transfer a ref, getter or value holds, or `null`                 |
| `useTransfers()`   | The provider's transfer list                                                      |
| `useDiagnostics()` | The diagnostics snapshot                                                          |

Call the composables in `setup`: they observe from mount to unmount.

## The first render

On the server, while hydrating and in an application that renders only on the client, the first render of a component reads `null` (`useTransfer`), an empty list (`useTransfers`) or an empty diagnostics snapshot (`useDiagnostics`): `state` `"active"`, no storages, no transfers, an empty queue. The real value is set when the component mounts, in the same tick and before the browser paints, so a template that shows something only while `state` is not `null` renders that part after its second pass. A server render therefore holds nothing of the server's Porter, and hydration matches.

## License

MIT
