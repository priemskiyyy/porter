---
description: "Porter's diagnostics: a lazily built snapshot of storages, queue and transfers, and a stream of typed events, with no key, URL or byte, and no cost while nobody observes."
---

# Diagnostics

`porter.diagnostics` is a passive view. The snapshot is built only when read, and an event only while someone listens, so observing costs nothing and starts nothing.

```ts
const { storages, transfers, queue } = porter.diagnostics.get();

const stop = porter.diagnostics.events.subscribe((event) => {
  if (event.type === "attempt-failed") {
    console.debug(event.transfer.id, event.error.code, event.effect);
  }
});
```

## The snapshot

| Field       | Holds                                                                                            |
| ----------- | ------------------------------------------------------------------------------------------------ |
| `state`     | `active` or `disposed`                                                                           |
| `storages`  | Each storage's name, adapter, operations, and the write's sources and modes                      |
| `transfers` | Each listed transfer's id, storage, status, attempt, progress, effect, timestamps and error code |
| `queue`     | Attempts `running` and writes `waiting`                                                          |

The snapshot can be one step behind for whoever reads it inside of a listener. `porter.transfers` tells its listeners before the snapshot is renewed, so `diagnostics.get()` in one of them can lack the transfer that just joined, or still hold the one that just left, and so can whatever that listener sets off. And a transfer that a listener of the snapshot ends in the turn it was written keeps its old status in the snapshot until the next change. The transfer itself is never behind: read `transfer.state.get()` there.

## Events

| Type                 | When                                                                 |
| -------------------- | -------------------------------------------------------------------- |
| `transfer-queued`    | A write was asked for                                                |
| `attempt-started`    | An attempt took a slot                                               |
| `stage-entered`      | An attempt entered `transferring` or `finalizing`                    |
| `attempt-failed`     | An attempt failed, with its code and effect                          |
| `retry-scheduled`    | A retry was scheduled, with its delay                                |
| `transfer-succeeded` | A transfer ended committed, with its completion                      |
| `transfer-failed`    | A transfer ended failed, with its code and effect                    |
| `transfer-cancelled` | A transfer ended cancelled, with its effect                          |
| `cleanup-failed`     | An adapter's session failed to release what it held                  |
| `operation-failed`   | A stat, read, removal or access failed or was refused, with its code |
| `porter-disposed`    | The Porter was disposed                                              |

Every event is frozen, including its `error`, and carries a `timestamp` from the Porter clock. A listener that throws stops no other; its error is rethrown in a microtask for your error reporting, which in Node with no `uncaughtException` handler ends the process, so keep listeners from throwing. The same holds for a transfer's state subscribers and the snapshot's. Events are delivered one at a time, in the order they happen, unless a listener acts on the Porter from inside an event, for example by cancelling a transfer: the listeners after it then hear the consequence first, and the event that caused it second.

`porter-disposed` is the last event of everything that ran. `porter.dispose()` announces how each transfer and each read ended, and then the end of the Porter, before it returns. A listener that disposes the Porter while something is still being announced gets that order too: `porter-disposed` then waits until everybody heard the rest, and comes after `dispose()` returned. Two things can follow it. What you ask for afterwards is refused with `DISPOSED`, and announced. And an attempt that was in flight keeps its session until it settles, so a session that fails to release what it held tells its `cleanup-failed` later.
