---
description: "Server rendering with Porter's bindings: an empty transfer list and no subscription on the server, then the real state once the client mounts."
---

# Server rendering

Every binding renders on the server without a window and without subscribing to anything:

- `useTransfers()` reads an empty list, `useDiagnostics()` reads an empty snapshot (`state` `"active"`, no storages, no transfers, an empty queue), and `useTransfer(null)` reads `null`.
- React's server snapshot is empty; Vue, Solid and Svelte start observing on mount, which a server render never reaches.
- The client's hydrating pass reads the same values, so hydration matches, and the real state follows once it mounts. In a client-only Vue, Solid or Svelte application the first render reads them too, and the real state follows in the same tick, before the browser paints.

Create a Porter per signed-in account in the browser. A Porter on the server holds its own queue and transfers, which no client ever sees; create one per request if a server route writes files.
