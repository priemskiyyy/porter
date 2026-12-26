---
description: "Every state a Porter transfer passes through, what each snapshot carries, how progress is published, and how the terminal state is read."
---

# Transfers and effects

## States

| Status      | Carries            | Means                                                     |
| ----------- | ------------------ | --------------------------------------------------------- |
| `queued`    |                    | Waiting for a slot, or back in line after a retry wait    |
| `running`   | `stage`            | An attempt is `preparing`, `transferring` or `finalizing` |
| `retrying`  | `error`, `next.at` | An attempt failed with a failure a later one can get past |
| `succeeded` | `result`           | Committed; `result.completion` says who confirmed it      |
| `failed`    | `error`            | Ended with a `PorterError`                                |
| `cancelled` |                    | Ended by `cancel()`, its signal or `porter.dispose()`     |

Every snapshot also carries `attempt`, `progress`, `effect` and `timestamps`. Snapshots are frozen and keep their identity until something changes, so a UI can compare them by reference. What a snapshot holds is frozen too, but the `PorterError` inside a `failed` or `retrying` state is an ordinary error object: do not change it.

## Progress

`progress` is `{ transferred, total }` in bytes. `total` is `null` when nothing knows the size, and `0` for an empty file. Updates are published at most every 100 milliseconds, and the latest sample is never lost: the next state change carries it. `transferred` never goes back, not even when a retry starts over and reports fewer bytes; a success ends with `transferred` equal to `total`. Reaching the total says the bytes left, not that the provider kept them.

## The terminal state

A transfer ends exactly once. `transfer.result` resolves with the same frozen snapshot the state holds, and never rejects, so there is no unhandled rejection to guard against.

```ts
const outcome = await transfer.result;

if (outcome.status === "cancelled" && outcome.effect === "unknown") {
  render("Cancelled, but the file may still have been saved.");
}
```

## Validation

`validation.size.maximum` and `validation.contentTypes` are checked before the first attempt, and a refusal fails with `SIZE_LIMIT` or `CONTENT_TYPE_REJECTED` and effect `none`. A source that cannot say its size, such as a file URI picked without one, is held to the maximum as it goes, as far as its adapter reports progress: once the adapter reports sending more, or a larger total, the write fails with `SIZE_LIMIT` and keeps the effect it reached. `contentTypes` takes exact types, `type/*` families and `*/*`, and ignores case and parameters. A content type with a control character fails with `CONTENT_TYPE_REJECTED`. This is a check in your client: see [security](security.md) for what to enforce on the server.

## The transfer list

`porter.transfers` lists every running transfer and the ended ones that ended last, 50 by default (`limits.history`), in the order they were written, so a row keeps its place when its transfer ends. The list changes when a transfer joins or leaves it; each transfer's own state changes on its own. An ended transfer drops its source and its session. A failed transfer keeps the error the adapter threw, and a JavaScript engine can keep that error's stack, and through it the adapter's closures, alive until the transfer leaves the list, so a long history of failed writes of large files holds memory until it is trimmed. Lower `limits.history` if that matters.
