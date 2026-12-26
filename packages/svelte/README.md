# @priemskiyyy/porter-svelte

Svelte 5 utilities for Porter. The binding holds no logic: a provider component that publishes one Porter, and utilities whose `current` reads its observables reactively. A new transfer and its state always arrive together.

## Installation

```sh
pnpm add @priemskiyyy/porter @priemskiyyy/porter-svelte
```

It needs Svelte 5.29 or newer, the oldest release its tests run against. Before 5.14.3 the provider component does not compile.

## Use it

```svelte
<script lang="ts">
  import { PorterProvider } from "@priemskiyyy/porter-svelte";
  import { porter } from "./porter";
  import Queue from "./Queue.svelte";
</script>

<PorterProvider {porter}><Queue /></PorterProvider>
```

```svelte
<script lang="ts">
  import { useTransfers } from "@priemskiyyy/porter-svelte";

  const transfers = useTransfers();
</script>

<p>{transfers.current.length} uploads</p>
```

Register the Porter once, next to it:

```ts
import { Porter } from "@priemskiyyy/porter";
import { memory } from "@priemskiyyy/porter-memory";
import type { RegisteredPorter } from "@priemskiyyy/porter-svelte";

export const porter = new Porter({ storages: { photos: memory() } });

declare module "@priemskiyyy/porter-svelte" {
  interface Register {
    porter: typeof porter;
  }
}

// Every utility now answers this Porter, typed by its storages.
export const registered: RegisteredPorter = porter;
```

## API

| Export             | What it does                                                                        |
| ------------------ | ----------------------------------------------------------------------------------- |
| `PorterProvider`   | Publishes one Porter; mounting starts nothing and unmounting cancels nothing        |
| `usePorter()`      | The provider's Porter through `current`; throws `INVALID_CONFIGURATION` outside one |
| `useTransfer(fn)`  | The state of the transfer a getter answers, or `null`                               |
| `useTransfers()`   | The provider's transfer list                                                        |
| `useDiagnostics()` | The diagnostics snapshot                                                            |

Call the utilities during component initialization, at the top level of a `<script>`. They read the provider through the component context and create effects, which Svelte allows only there; called from an event handler or a timer, `getContext` fails with Svelte's own `lifecycle_outside_component` error, not `INVALID_CONFIGURATION`.

Effects never run on the server, so a server render reads empty values: `null`, an empty list, and an empty diagnostics snapshot (`state` `"active"`, no storages, no transfers, an empty queue), which is also what hydration reads first. A component in an application that renders only on the client renders once with the same empty values before the effects set the real ones, in the same tick and before the browser paints.

## License

MIT
