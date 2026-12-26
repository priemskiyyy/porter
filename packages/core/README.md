# @priemskiyyy/porter

Typed file writes and uploads with honest transfer state, for the web and React Native. The core owns the part every upload gets wrong: a transfer that returns at once and settles once, a queue with a concurrency limit, retries that only replay what is safe to replay, cancellation that never claims a rollback, and a state that keeps three facts apart: the bytes were sent, the provider committed them, your backend confirmed them.

No dependencies, ESM only, no side effects on import. Storages come from adapters, one per provider. It needs TypeScript 5.7 or later, with the `dom` lib, `@types/node` or React Native's globals for `AbortSignal` and `Blob`.

## Installation

```sh
pnpm add @priemskiyyy/porter @priemskiyyy/porter-http @priemskiyyy/porter-xhr
```

## Use it

```ts
import { Porter, source } from "@priemskiyyy/porter";
import { http } from "@priemskiyyy/porter-http";
import { xhrTransport } from "@priemskiyyy/porter-xhr";

export const porter = new Porter({
  storages: {
    photos: http({
      transport: xhrTransport(),
      modes: ["create"],
      prepare: (intent, { signal }) => api.uploads.sign(intent, { signal }),
      complete: (receipt, { signal }) =>
        api.uploads.confirm(receipt, { signal }),
    }),
  },
  limits: { concurrency: 3 },
});

const transfer = porter
  .storage("photos")
  .scope("albums", "summer")
  .file(picked.name)
  .write(source.blob(picked), {
    mode: "create",
    validation: { size: { maximum: 20_000_000 }, contentTypes: ["image/*"] },
  });

const stop = transfer.state.subscribe(() => render(transfer.state.get()));
const outcome = await transfer.result;

stop();
```

`file()` throws `INVALID_KEY` for a name that is empty, `.` or `..`, or holds `/`, `\`, a control character or an unpaired surrogate, and a picked file's name can. Build the key from something you control, such as an id, unless you have checked the name.

Storage names, the methods a file has and the sources and modes a write takes all follow the adapter's type: an upload-only storage has no `bytes()`, a browser transport takes no React Native file URI, and a provider that cannot refuse an overwrite offers no `create`.

## A transfer

`write()` returns a `Transfer` at once. It starts on a later turn and runs whether or not anything observes it.

| Status      | Means                                                                              |
| ----------- | ---------------------------------------------------------------------------------- |
| `queued`    | Waiting for a slot                                                                 |
| `running`   | An attempt is preparing, transferring or finalizing                                |
| `retrying`  | An attempt failed with a failure a later one can get past; `next.at` says when     |
| `succeeded` | Committed, and confirmed by your backend when `result.completion` is `application` |
| `failed`    | Ended with `error`, a `PorterError` whose `code` says what happened                |
| `cancelled` | Ended by `cancel()`, its signal or `porter.dispose()`                              |

Every snapshot carries `effect`: `none` while no byte could have changed the destination, `unknown` once one could, `committed` once the provider acknowledged the write. A cancelled or failed transfer keeps the effect it reached, so "it may still have been saved" is an answer, not a guess. `transfer.result` resolves once with the terminal snapshot and never rejects.

## Retries, cancellation and deadlines

- A failure is retried only when its code is `NETWORK`, `RATE_LIMITED` or `UNAVAILABLE` and the attempts allow it: 3 by default, with full-jitter backoff that starts at 500 ms, doubles per attempt and stops at 30 s, and never waits less than the provider's `Retry-After`. A `Retry-After` longer than `retry.delay.maximum` ends the transfer instead of parking it.
- An unknown effect is replayed only by an `upsert`, where sending the same bytes again cannot do worse. A `create` whose bytes may have arrived fails instead of racing itself.
- An attempt after a commit only confirms: Porter keeps the commit and never asks the adapter to send the file again.
- `cancel()` ends the transfer now and aborts the provider's work. Work already in flight keeps its slot until it settles, so the concurrency limit stays honest.
- `timeout` covers the wait in the queue, every attempt, every retry wait and the confirmation, and fails with `TIMEOUT`.

## Reads

`stat()`, `bytes()`, `text()`, `remove()` and `access()` exist where the adapter provides them, as a memory storage's `drafts` does and the upload-only `photos` does not. Each answers a result union and never rejects: `found`, `missing` or `failed`. A read always names its maximum: an adapter stops early when it can, and Porter fails an answer longer than the maximum with `SIZE_LIMIT`.

```ts
const answer = await porter.storage("drafts").file("cover.jpg").stat();

if (answer.status === "found") {
  console.log(answer.metadata.size);
}
```

## Testing

`@priemskiyyy/porter/mock` has `createMockStorage()`, a storage your tests script attempt by attempt, and `createTestClock()`, a clock that moves when the test says so. `@priemskiyyy/porter/testing` has `testStorageAdapter()`, the conformance suite every adapter runs, with no test runner of its own.

```ts
import { Porter, source } from "@priemskiyyy/porter";
import { createMockStorage, createTestClock } from "@priemskiyyy/porter/mock";

const { storage, control } = createMockStorage();
const clock = createTestClock();
const drafts = new Porter({ storages: { drafts: storage }, clock });

control.script({ outcome: "fail", code: "NETWORK" });

const retried = drafts
  .storage("drafts")
  .file("note.txt")
  .write(source.bytes(new TextEncoder().encode("Hello")), { mode: "create" });
```

## License

MIT
