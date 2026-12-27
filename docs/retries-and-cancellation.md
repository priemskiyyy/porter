---
description: "Which failures Porter retries, how an unknown effect limits a replay, how an attempt after a commit only confirms, and what cancelling and deadlines do."
---

# Retries and cancellation

## What is retried

A failed attempt is retried when all of these hold:

1. Its code is `NETWORK`, `RATE_LIMITED` or `UNAVAILABLE`.
2. Attempts remain: 3 per write by default (`retry.attempts`, the first included).
3. The effect allows it: `none` and `committed` always do; `unknown` only for an `upsert`.

A `create` whose bytes may have arrived is never replayed: the second attempt could fail with `ALREADY_EXISTS` against its own first. An `upsert` sends the same bytes to the same key, which cannot leave the destination worse than one send.

The wait is full-jitter exponential backoff: anywhere from zero up to a step that starts at 500 milliseconds, doubles per attempt and stops at 30 seconds (`retry.delay.base` and `retry.delay.maximum`). When the provider sent a `Retry-After`, the wait is never shorter than it. A `Retry-After` longer than `retry.delay.maximum` ends the transfer with the provider's error instead of parking it for longer than the application allows; one equal to the maximum is waited for. Both delays take at most 2,147,483,647 milliseconds, the longest a timer holds. A waiting retry frees its slot, so other writes run meanwhile, and goes back to the front of the queue when its wait ends.

## An attempt after a commit

Once the provider committed the file, Porter never asks the adapter to send it again: a failed confirmation by your backend is retried on its own, as an attempt that only confirms. The first two rules above hold for it too: the confirmation has to throw a `PorterError` with `NETWORK`, `RATE_LIMITED` or `UNAVAILABLE`. Any other error, a plain `Error` of your API client included, is a `PROVIDER` failure and ends the transfer `failed` with effect `committed`.

## Cancelling

`transfer.cancel()` ends the transfer synchronously and aborts the provider's work. It never recalls bytes: the cancelled state keeps the effect it reached. Work already in flight keeps its queue slot until it settles, so a provider that ignores the abort still counts against the concurrency limit.

```ts
import { source } from "@priemskiyyy/porter";

const controller = new AbortController();

const transfer = porter
  .storage("photos")
  .file("cat.jpg")
  .write(source.blob(picked), {
    mode: "create",
    signal: controller.signal,
    timeout: 60_000,
  });

controller.abort();
```

A `signal` cancels the write when it aborts, and a signal aborted before the write reaches no provider at all.

## Deadlines

`timeout`, in milliseconds, covers the wait in the queue, every attempt, every retry wait and the confirmation by your backend. When it passes, the transfer fails with `TIMEOUT`, and the effect it reached stays: a deadline that passes during the confirmation fails with the effect `committed`. It takes at most 2,147,483,647 milliseconds.

## Disposing

`porter.dispose()` cancels every transfer and operation, synchronously, and refuses later writes with `DISPOSED`. It never closes an adapter's SDK. The [diagnostics](diagnostics.md#events) announce each of these ends first, and `porter-disposed` last.

## Writing again after a failure

Porter stops after its attempts, and it does not hold back an application that writes again each time. A listener that answers every failed state with a new write goes on for as long as the server is down, and sends the bytes each time. A refusal that needs no provider, such as `QUEUE_FULL`, `SIZE_LIMIT` or `DISPOSED`, comes back within the same turn, so such a listener then never lets the page do anything else. Write again when a person asks for it, or after a wait of your own.
