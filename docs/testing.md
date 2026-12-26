---
description: "Test code that uses Porter with the mock storage and the test clock, and test an adapter with the runner-free conformance suite."
---

# Testing

## Your application

`createMockStorage()` from `@priemskiyyy/porter/mock` is a storage with every operation that your test scripts attempt by attempt. `createTestClock()` moves time only when the test says so, so retries and deadlines run without waiting.

```ts
import { Porter, source } from "@priemskiyyy/porter";
import { createMockStorage, createTestClock } from "@priemskiyyy/porter/mock";

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const { storage, control } = createMockStorage();
const clock = createTestClock();
const files = new Porter({ storages: { photos: storage }, clock });

control.script({ outcome: "fail", code: "NETWORK" }, { outcome: "succeed" });

const transfer = files
  .storage("photos")
  .file("cat.jpg")
  .write(source.bytes(new Uint8Array([1, 2, 3])), { mode: "create" });

// An attempt starts on a later turn, so let the first one fail before moving time.
await flush();
clock.advance(1_000);

const outcome = await transfer.result;
```

`advance` throws `INVALID_CONFIGURATION` for a negative or non-finite number of milliseconds.

| Control            | Does                                                                         |
| ------------------ | ---------------------------------------------------------------------------- |
| `script(...)`      | Plans the next attempts: `succeed`, `fail` with a code and effect, or `hold` |
| `held()`           | The attempts waiting on `hold`, to `release()` or `fail()`                   |
| `file(key)`        | A stored file's bytes and metadata                                           |
| `seed(key, bytes)` | Puts a file in place, as another client would                                |
| `calls()`          | Every provider call so far                                                   |
| `sessions()`       | Sessions created and not yet disposed                                        |

## An adapter

`testStorageAdapter` from `@priemskiyyy/porter/testing` runs the adapter contract through a real Porter runtime, with no test runner of its own. See [writing an adapter](writing-an-adapter.md).

## A transport

`testHttpTransport` from the same entry runs the contract the HTTP adapters rely on against a transport and its fake server: signed headers and content types sent as signed, form parts, byte ranges, progress within the body, lowercase response headers, a capped body, a refusal answered rather than thrown, `NETWORK` for no answer and `CANCELLED` for an abort. Give it a harness whose `create()` answers a fresh `HttpTransportFixture`: the transport, a `source` for bytes the fake can read, `answer` to script the next response, `received` for what arrived, and `calls` for what the transport asked of its platform.

```ts
import { testHttpTransport } from "@priemskiyyy/porter/testing";
import type { HttpTransportFixture } from "@priemskiyyy/porter/testing";

// Your transport over its fake server, fresh for every check.
declare const createFixture: () => HttpTransportFixture<"blob" | "bytes">;

const { passed } = await testHttpTransport({
  name: "my-transport",
  create: createFixture,
});
```
