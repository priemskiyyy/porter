# @priemskiyyy/porter-react

React and React Native hooks for Porter. The binding holds no logic: a provider that publishes one Porter, and hooks over the observables it already has. Observing a transfer starts, holds and cancels nothing.

## Installation

```sh
pnpm add @priemskiyyy/porter @priemskiyyy/porter-react
```

## Use it

```tsx
import { Porter, source } from "@priemskiyyy/porter";
import type { Transfer } from "@priemskiyyy/porter";
import { memory } from "@priemskiyyy/porter-memory";
import {
  PorterProvider,
  usePorter,
  useTransfer,
} from "@priemskiyyy/porter-react";
import { useState } from "react";
import type { ChangeEvent } from "react";

export const porter = new Porter({ storages: { photos: memory() } });

declare module "@priemskiyyy/porter-react" {
  interface Register {
    porter: typeof porter;
  }
}

const Uploader = () => {
  const files = usePorter();
  const [transfer, setTransfer] = useState<Transfer | null>(null);
  const state = useTransfer(transfer);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0];

    if (picked === undefined) {
      return;
    }

    setTransfer(
      files
        .storage("photos")
        .file(picked.name)
        .write(source.blob(picked), { mode: "create" }),
    );
  };

  return (
    <label>
      {state?.status ?? "Choose a photo"}
      <input type="file" onChange={handleFileChange} />
    </label>
  );
};

export const Application = () => (
  <PorterProvider porter={porter}>
    <Uploader />
  </PorterProvider>
);
```

## API

| Export             | What it does                                                                                    |
| ------------------ | ----------------------------------------------------------------------------------------------- |
| `PorterProvider`   | Publishes one Porter; mounting starts nothing and unmounting cancels nothing                    |
| `usePorter()`      | The provider's Porter, typed by `Register`; throws `INVALID_CONFIGURATION` outside a provider   |
| `useTransfer(t)`   | The transfer's state, or `null` for no transfer; one subscription however often it renders      |
| `useTransfers()`   | The provider's transfer list: running ones and the most recent ended ones, as they were written |
| `useDiagnostics()` | The diagnostics snapshot, for a status bar; use it in a small leaf component                    |

Augment `Register` once. Unregistered, the provider takes the untyped Porter, which no typed Porter is, so registration cannot be forgotten.

`useDiagnostics()` renders its component again for every change of the snapshot, and Porter publishes a running transfer's progress every 100 ms, so keep it in a small component of its own instead of the root of a screen. `useTransfers()` changes only when a transfer joins or leaves the list, and `useTransfer` only when its own transfer changes.

## Server rendering

A server render and the hydrating pass read an empty transfer list and an empty diagnostics snapshot (`state` `"active"`, no storages, no transfers, an empty queue), so the HTML holds nothing of the server's Porter and hydration matches. The real values follow as soon as the client renders. `useTransfer(null)` reads `null`, and nothing subscribes during a server render.

## Next.js and other Server Component frameworks

The entry begins with `"use client"`, so it can be imported from a Server Component, where it becomes a client boundary. The hooks run in Client Components only.

## License

MIT
