---
description: "How Porter works inside: the owner of each piece of state, the path of a write, and the invariants with the tests that guard them."
---

# Runtime architecture

Every piece of state has one owner. The core's root entry exports the values `Porter`, `PorterError` and `source` and the types that describe their arguments and answers; `./mock` and `./testing` export the test helpers. Everything else is internal.

## Owners

| Owner               | Owns                                                                                       |
| ------------------- | ------------------------------------------------------------------------------------------ |
| `Porter`            | The storages, the options, and the public facade                                           |
| `Runtime`           | The queue, the transfer list, the operations in flight and the diagnostics                 |
| `TransferExecution` | One transfer: its phase, its session, its effect, its commit, its snapshots and its result |
| `TransferQueue`     | Slots and waiting writes, in order                                                         |
| `TransferRegistry`  | The listed transfers and their history                                                     |
| `ProgressThrottle`  | One transfer's unpublished progress sample                                                 |
| `PendingOperation`  | One stat, read, removal or access, answered exactly once                                   |
| `Diagnostics`       | The lazy snapshot and the event listeners                                                  |

## The path of a write

1. `file.write()` copies the options, builds the request and returns the transfer, `queued`.
2. On a later turn the transfer is admitted: refused if the Porter was disposed, the adapter did not declare its mode or source kind, or the validation fails, then the adapter creates its session and the transfer joins the queue.
3. A slot runs one attempt: `running`, then the adapter's stages, progress and effects, until `run` resolves with the commit and the effect is `committed`.
4. When the commit carries a `confirm`, the transfer enters `finalizing` and runs it; an attempt after the commit only confirms. A success ends it `succeeded`, as `application` when a confirmation ran and `provider` otherwise. A failure a later attempt can get past, with an effect that allows a replay, waits in `retrying` and goes back to the front of the queue; any other failure ends it `failed`.
5. `cancel()`, the signal, the deadline or `dispose()` end it at once. An attempt still in flight keeps its slot and its session until it settles; then the session is disposed.

## Invariants and their tests

| Invariant                                                 | Test                                                                                                                                                                   |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A write returns queued and starts on a later turn         | `writes.test.ts`: "a write returns queued at once and starts on a later turn"                                                                                          |
| A transfer ends once and `result` never rejects           | `lifecycle.test.ts` (randomized, with re-entrant listeners), `reentrancy.test.ts`, and `writes.test.ts`: "the result promise never rejects, even when the write fails" |
| A create whose bytes may have arrived is never replayed   | `retries.test.ts`: "a create whose bytes may have arrived is never replayed"                                                                                           |
| An attempt after a commit only confirms                   | `retries.test.ts`: "a confirmation that fails after the commit is retried on its own, and the file is never sent again"                                                |
| A retry fires from its own timer                          | `retries.test.ts`: "the retry fires from its own timer, whatever the monotonic clock reads"                                                                            |
| A commit is never taken back                              | `retries.test.ts`: "a commit is never taken back by a report that arrives while it is confirmed"                                                                       |
| A late callback cannot move a later attempt               | `cancellation.test.ts`: "a callback from an earlier attempt cannot move a later one"                                                                                   |
| Work in flight keeps its slot                             | `cancellation.test.ts`: "a transfer that ended while its attempt was in flight keeps its slot until the attempt settles"                                               |
| A session is disposed after its attempt settled           | `cancellation.test.ts`: "a session is disposed only after its in-flight attempt settled"                                                                               |
| A finished write is never aborted                         | `writes.test.ts`: "a successful write never aborts its signal, so an adapter's abort cleanup cannot undo it"                                                           |
| A slot is free in the turn that tells how its write ended | `scheduling.test.ts`: "a write asked for as the last one ends takes its slot, also when nothing may wait"                                                              |
| Every promise of the docs holds in every order of events  | `laws/orders.test.ts`, which plays them against a server with its own truth                                                                                            |
| A late grant is released                                  | `files.test.ts`: "a grant that arrives after its operation ended is released, since nobody else can"                                                                   |
| Reads never wait for a write slot                         | `scheduling.test.ts`: "reads never wait for a write slot"                                                                                                              |
| The end of the Porter is announced after what it ended    | `diagnostics.test.ts`: "disposing tells how each transfer and each read ended before it says that it is over, and nothing after that"                                  |
| Diagnostics carry no key                                  | `diagnostics.test.ts`: "the snapshot names storages and transfers, and never a key"                                                                                    |
