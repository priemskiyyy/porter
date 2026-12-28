---
description: "Write a Porter storage adapter: a cold factory over an injected SDK, honest modes and effects, one session per transfer, and the conformance suite every adapter runs."
---

# Writing an adapter

An adapter is a plain object: a `name` for diagnostics, the `native` SDK you were given, and `operations`. Each operation is optional, and a file reference has exactly the methods its adapter provides.

```ts
import { PorterError } from "@priemskiyyy/porter";
import type { StorageAdapter, WriteOperation } from "@priemskiyyy/porter";

type NotesStorage = StorageAdapter<
  null,
  { write: WriteOperation<"bytes", "upsert"> }
>;

export const notes = (): NotesStorage => ({
  name: "notes-api",
  native: null,
  operations: {
    write: {
      sources: ["bytes"],
      modes: ["upsert"],
      createSession: ({ key, source }) => ({
        run: async ({ signal, stage, progress, effect }) => {
          stage("transferring");

          if (signal.aborted) {
            throw new PorterError({ code: "CANCELLED" });
          }

          effect("unknown");
          await api.notes.put(key, source.bytes, { signal });
          progress(source.size, source.size);

          // Resolving is the commit: Porter marks the effect committed.
          return {
            metadata: {
              size: source.size,
              contentType: null,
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

## The rules

1. **The factory is cold.** Creating the adapter calls nothing.
2. **Take what the application set up.** Type an SDK structurally as `<Name>Like`, naming only what you call, and never import it at runtime.
3. **List only what the provider enforces.** List `create` only when the provider refuses an existing file itself. Never read first and write unconditionally.
4. **Report the effect honestly.** `unknown` before a byte that could change the destination leaves, `none` again when the provider answered that it kept nothing. The commit is `run` resolving, so resolve only once the provider acknowledged. Check `signal.aborted` after your last `stage` or `progress` call and right before `effect("unknown")`, with no `await` between: those calls can end the transfer (a cancel, the size limit), and Porter ignores an effect reported after that. Porter never calls `run` for an attempt that already ended, and a `none` never clears the `unknown` an earlier attempt left.
5. **Throw a `PorterError` whose code says what happened**, with the provider's error as `cause` and none of its text in the message. `NETWORK`, `RATE_LIMITED` and `UNAVAILABLE` are retried. An adapter over an `HttpTransport` reports `none` when `send` fails with a `PorterError` of any code but `NETWORK` and `CANCELLED`, since only those say bytes may have left. A transport that throws anything else has broken its contract, and the effect stays as it was.
6. **Leave the commit to Porter.** `run` is never called again once it resolved. A confirmation by your backend goes in the answer's `confirm`: Porter runs it as the finalizing stage, retries it alone when it throws a `PorterError` with a code from rule 5, and completes the write as `application`. An application's own callback often throws a plain error, which Porter takes as `PROVIDER` and never retries: map it, or say so to the application. A resumable protocol keeps what it needs to resume in the session.
7. **Release in `dispose`.** It runs once, after the last attempt settled.
8. **Take the time from `context.clock`**, and the timers and the randomness too, so a test can hold them still. Porter binds the clock of the application, so each method works without its object, also when that clock is a class. `context.clock` is therefore another object than the one passed to `new Porter`: it has the four methods of `PorterClock` and nothing else, and is never `===` to it.
9. **Write functions that need no `this`.** Porter calls `stat`, `read`, `remove`, `access`, a commit's `confirm` and a grant's `release` without their object, so a method of a class loses its `this` there. It also copies `operations`, which leaves out what a class keeps on its prototype: such an operation answers `UNSUPPORTED`. Write arrow functions in an object, as above, or bind each method. `createSession`, a session's `run` and `dispose`, and a transport's `send` are called on their object.

A read answers `null` for a missing file and throws `SIZE_LIMIT` rather than returning more than `size.maximum` bytes.

## The conformance suite

Every adapter runs `testStorageAdapter` from `@priemskiyyy/porter/testing`, with no test runner of its own. Each check that applies to the operations the adapter provides runs on a fresh instance, through a real Porter runtime, and the first failure throws.

```ts
import { source } from "@priemskiyyy/porter";
import { testStorageAdapter } from "@priemskiyyy/porter/testing";

const { passed, skipped } = await testStorageAdapter({
  name: "notes-api",
  create: () => notes(),
  source: (bytes, hints) => source.bytes(bytes, hints),
  calls: () => 0,
});
```

The suite checks that construction calls nothing, that a write commits with progress within its total, that an empty file and a key inside a scope write and read back, that `create` refuses an existing file and keeps it, that `upsert` replaces, that a write cancelled in any state it tells once it began to transfer stored nothing unless it says so, and that reads, removals and access answer found, missing and the size limit as the contract says. `skipped` names the checks that do not apply to what your adapter provides, such as `create` for an upsert-only storage; pin it in your test, so a check that stops applying is noticed.
