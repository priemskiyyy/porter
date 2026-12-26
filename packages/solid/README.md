# @priemskiyyy/porter-solid

Solid primitives for Porter. The binding holds no logic: a provider that publishes one Porter, and primitives that expose its observables as accessors. A new transfer and its state always arrive in the same pass, never the old state with the new handle.

## Installation

```sh
pnpm add @priemskiyyy/porter @priemskiyyy/porter-solid
```

## Use it

```tsx
import { Porter } from "@priemskiyyy/porter";
import type { Transfer } from "@priemskiyyy/porter";
import { memory } from "@priemskiyyy/porter-memory";
import { PorterProvider, useTransfer } from "@priemskiyyy/porter-solid";

export const porter = new Porter({ storages: { photos: memory() } });

declare module "@priemskiyyy/porter-solid" {
  interface Register {
    porter: typeof porter;
  }
}

export const UploadStatus = (props: { transfer: Transfer | null }) => {
  const state = useTransfer(() => props.transfer);

  return <span>{state()?.status ?? "idle"}</span>;
};

export const Application = (props: { transfer: Transfer | null }) => (
  <PorterProvider porter={porter}>
    <UploadStatus transfer={props.transfer} />
  </PorterProvider>
);
```

## API

| Export             | What it does                                                                     |
| ------------------ | -------------------------------------------------------------------------------- |
| `PorterProvider`   | Publishes one Porter; mounting starts nothing and unmounting cancels nothing     |
| `usePorter()`      | The provider's Porter as an accessor; throws `INVALID_CONFIGURATION` outside one |
| `useTransfer(fn)`  | The state of the transfer an accessor answers, or `null`                         |
| `useTransfers()`   | The provider's transfer list                                                     |
| `useDiagnostics()` | The diagnostics snapshot                                                         |

A server render and the hydrating pass read empty values; observing starts on mount. So does the first render of an application that renders only on the client: it reads `null`, an empty list or an empty diagnostics snapshot (`state` `"active"`, no storages, no transfers, an empty queue), and the real value follows when the component mounts, in the same tick and before the browser paints. A server render therefore holds nothing of the server's Porter, and hydration matches.

## License

MIT
