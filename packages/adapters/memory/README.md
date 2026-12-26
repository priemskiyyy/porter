# @priemskiyyy/porter-memory

A bounded in-memory storage for Porter, with every operation and both write modes, for tests, demos and drafts that need not outlive the page. Nothing is shared between two memory storages, and nothing survives a reload.

## Installation

```sh
pnpm add @priemskiyyy/porter @priemskiyyy/porter-memory
```

## Create a storage

```ts
import { Porter } from "@priemskiyyy/porter";
import { memory } from "@priemskiyyy/porter-memory";

export const drafts = new Porter({
  storages: { drafts: memory({ quota: { bytes: 1_048_576, files: 100 } }) },
});
```

## Options

| Option        | Type     | Description                                                            |
| ------------- | -------- | ---------------------------------------------------------------------- |
| `quota.bytes` | `number` | Bytes held at most, 64 MiB by default; a finite number of zero or more |
| `quota.files` | `number` | Files held at most, 1,000 by default; a finite number of zero or more  |

`NaN`, a negative number or `Infinity` throws `PorterError` with `INVALID_CONFIGURATION` when the storage is created.

## Capabilities

| Capability | Support                                                                                                                                               |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sources    | `bytes`, `blob`                                                                                                                                       |
| Modes      | `create` and `upsert`, checked and committed in one synchronous step                                                                                  |
| Operations | `write`, `stat`, `read`, `remove`, `access` (an object URL that `release` revokes)                                                                    |
| Progress   | One step, when the bytes are stored                                                                                                                   |
| Platforms  | Browsers and Node; React Native for everything but `access`, which needs a Blob built from bytes and `URL.createObjectURL`, and answers `UNSUPPORTED` |

## How a failure is mapped

| Situation                                 | Code                                    |
| ----------------------------------------- | --------------------------------------- |
| `create` over an existing file            | `ALREADY_EXISTS`                        |
| A write past either quota                 | `QUOTA_EXCEEDED`                        |
| A source larger than the whole byte quota | `QUOTA_EXCEEDED`, before a Blob is read |
| A Blob that cannot be read                | `SOURCE_UNREADABLE`                     |
| A read over its maximum                   | `SIZE_LIMIT`                            |

## What Porter does not normalize

- Memory is not durable: a reload, a crash or a second tab starts empty.
- The byte quota counts the bytes of the files. Custom metadata is kept but not counted, so a large `custom` object is not bounded by it.
- An `access` URL is a `blob:` URL of the page's own origin, typed with the content type you declared. A stored `text/html` file that the page navigates to, opens in a frame or in a window runs its script with the page's origin. Use an `access` URI for `img`, `video` and downloads only.
- React Native's Blob has no `arrayBuffer()`, so a Blob is read through `FileReader` there, which React Native implements natively.

## Tests

The adapter's own tests and the shared conformance suite run in Node. No browser run is claimed for `access`.

## License

MIT
