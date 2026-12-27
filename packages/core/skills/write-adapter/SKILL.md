---
name: write-adapter
description: "Use when connecting a storage provider, an upload API or an HTTP client that @priemskiyyy/porter has no package for: writing a storage adapter over an SDK or a backend, writing an HttpTransport, deciding what effect to report, which modes to list and what to retry, and proving it with the conformance suites. Not for using the shipped adapters (porter-transfers)."
metadata:
  purpose: "Teach the rules that keep an adapter honest: effects reported before the bytes leave, no mode the provider does not enforce, no commit without an answer, and conformance suites that prove it."
  type: core
  library: "@priemskiyyy/porter"
  library_version: "0.1.0"
sources:
  - src/types/StorageAdapter.ts
  - src/types/WriteOperation.ts
  - src/types/AttemptContext.ts
  - src/testing/testStorageAdapter.ts
  - priemskiyyy/porter:docs/writing-an-adapter.md
  - priemskiyyy/porter:docs/testing.md
requires:
  - porter-transfers
---

# Write an adapter

An adapter is a plain object: a `name`, the `native` SDK it was given, and `operations`. It maps one provider and nothing more. Porter owns the queue, the attempts, the retries, the deadline and the state.

First ask whether you need one. A backend that signs requests works with `@priemskiyyy/porter-http`, and only an HTTP client of its own needs an `HttpTransport`.

## Rules

- The factory is cold: it calls and reads nothing.
- Take the SDK from the application, typed structurally with only what you call. Never import it at runtime.
- List `create` only when the provider refuses an existing file itself. A read followed by a write is no `create`.
- Call `effect("unknown")` right before the first byte that could change the destination leaves, and check `signal.aborted` right before that with no `await` in between.
- Call `effect("none")` only when the provider answered that it kept nothing. When in doubt leave it `unknown`.
- Resolve `run` only when the provider acknowledged the write. Porter takes it as stored from then on, and never calls `run` again.
- Never retry inside of the adapter, and switch off the retries of the SDK where you can.
- Write `stat`, `read`, `remove`, `access`, `confirm` and `release` as functions that need no `this`: Porter calls them without their object, and an operation on the prototype of a class is not found at all. The methods of `context.clock` need no object either, so `const { now, setTimer } = clock` works.
- Throw a `PorterError` with a code. Keep the provider's error as `cause`, and its text out of the message.

## A storage

```ts
import { PorterError } from "@priemskiyyy/porter";
import type { StorageAdapter, WriteOperation } from "@priemskiyyy/porter";

type Answer = { status: number };

/** The part of the SDK this adapter calls. */
export type BucketLike = {
  put: (
    key: string,
    body: Uint8Array<ArrayBuffer>,
    options: { ifAbsent: boolean; signal: AbortSignal },
  ) => Promise<Answer>;
};

export type BucketStorage<TSdk extends BucketLike> = StorageAdapter<
  TSdk,
  { write: WriteOperation<"bytes", "create" | "upsert"> }
>;

const getError = (status: number) => {
  if (status === 401 || status === 403) {
    return new PorterError({ code: "UNAUTHORIZED" });
  }

  if (status === 412) {
    return new PorterError({ code: "ALREADY_EXISTS" });
  }

  if (status === 429) {
    return new PorterError({ code: "RATE_LIMITED" });
  }

  if (status >= 500) {
    return new PorterError({ code: "UNAVAILABLE" });
  }

  return new PorterError({ code: "PROVIDER" });
};

export const bucket = <TSdk extends BucketLike>(
  sdk: TSdk,
): BucketStorage<TSdk> => ({
  name: "bucket",
  native: sdk,
  operations: {
    write: {
      sources: ["bytes"],
      // The provider refuses an existing file by itself when `ifAbsent` is set.
      modes: ["create", "upsert"],
      createSession: ({ key, mode, source, metadata }) => ({
        run: async ({ signal, stage, effect }) => {
          stage("transferring");

          if (signal.aborted) {
            throw new PorterError({ code: "CANCELLED" });
          }

          effect("unknown");

          let answer: Answer;

          try {
            answer = await sdk.put(key, source.bytes, {
              ifAbsent: mode === "create",
              signal,
            });
          } catch (error) {
            // No answer came. The file may be there, so the effect stays unknown.
            throw new PorterError({
              code: signal.aborted ? "CANCELLED" : "NETWORK",
              cause: error instanceof Error ? error : undefined,
            });
          }

          if (answer.status !== 200) {
            // A 4xx refused the request. A 5xx does not say what was kept.
            if (answer.status >= 400 && answer.status < 500) {
              effect("none");
            }

            throw getError(answer.status);
          }

          return {
            metadata: {
              size: source.size,
              contentType: metadata.contentType,
              modified: null,
              custom: {},
            },
          };
        },
      }),
    },
  },
});
```

## What decides the effect

| What came back                                   | `effect`                     | Why                              |
| ------------------------------------------------ | ---------------------------- | -------------------------------- |
| An error before anything was sent                | `none`, never set to unknown | Nothing left                     |
| A refusal of this request                        | `none`                       | The provider kept nothing        |
| No answer, a 5xx, a cancel in flight             | `unknown`                    | The bytes may be there           |
| A refusal from an SDK that sends again by itself | `unknown`                    | It may refuse its own first copy |
| Success                                          | resolve `run`                | Porter calls it `committed`      |

Porter reads the effect to decide about a retry: an `unknown` `create` is never sent again. A wrong `none` therefore sends a file twice, or tells a user that it was not saved while it was.

## More than one request

- Keep what a retry needs, such as an upload id or an offset, in the closure of `createSession`. `run` is called once for each attempt of the same session.
- Send nothing twice without an end: when the provider answers a chunk and its offset did not move, throw `UNAVAILABLE`.
- Release in `dispose`. It runs once, after the last attempt settled.
- A confirmation by a backend goes into the answer's `confirm`, and not into `run`. Porter retries it alone, and only when it throws a `PorterError` with `NETWORK`, `RATE_LIMITED` or `UNAVAILABLE`. A callback of the application often throws a plain `Error`, which becomes `PROVIDER` and ends the transfer: catch it and throw `UNAVAILABLE` when a later call can work.

## Reads

`stat`, `read` and `access` answer `null` for a missing file, and `remove` answers `"missing"`. A `read` throws `SIZE_LIMIT` before it loads more than `size.maximum`. An `access` that makes an object URL hands back a `release`: Porter calls it itself when nobody waits for the answer any more. A `release` that throws or rejects never reaches the application's code: Porter reports it as an uncaught error, like a listener that throws.

## Prove it

```ts
import { source } from "@priemskiyyy/porter";
import { testStorageAdapter } from "@priemskiyyy/porter/testing";

// Your fake of the SDK, modelled on a named version of it, and fresh for each check.
declare const createFake: () => {
  sdk: BucketLike;
  calls: () => number;
  answerNext: (status: number) => void;
  storeThenDrop: () => void;
};

let fake = createFake();

const { passed, skipped } = await testStorageAdapter({
  name: "bucket",
  create: () => {
    fake = createFake();

    return bucket(fake.sdk);
  },
  source: (bytes, hints) => source.bytes(bytes, hints),
  calls: () => fake.calls(),
  faults: {
    refuse: () => fake.answerNext(403),
    loseAnswer: () => fake.storeThenDrop(),
  },
});
```

Look at `skipped`: a check that does not apply proves nothing. A transport runs `testHttpTransport` in the same way. Read the source of the SDK before you write its fake: which failures it swallows, what it sends again by itself, and what its promise says after a cancel.

## Common mistakes

### `effect("none")` for every error

Wrong:

```ts
import { PorterError } from "@priemskiyyy/porter";
import type { AttemptContext } from "@priemskiyyy/porter";

export const fail = ({ effect }: AttemptContext) => {
  effect("none");

  throw new PorterError({ code: "NETWORK" });
};
```

Right:

```ts
import { PorterError } from "@priemskiyyy/porter";

export const loseAnswer = () => {
  // The effect stays unknown, as it was before the request left.
  throw new PorterError({ code: "NETWORK" });
};
```

`NETWORK` is retried, so with `none` a stored `create` is sent again and fails against itself. Source: docs/writing-an-adapter.md, rule 4.

### `create` from a check and a write

`if (!(await exists(key))) await put(key)` overwrites whatever somebody else stored in between. List `upsert` only. Source: docs/writing-an-adapter.md, rule 3.

### Trusting that the SDK reports every failure

Some answer success after they cut a file short, or send an empty body for a file they could not open. Compare the size of what was staged or stored with what was asked for. Source: docs/adapters/expo.md and docs/adapters/react-native-blob-util.md.
