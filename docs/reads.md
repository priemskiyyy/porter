---
description: "Reading, stating, removing and granting access to stored files with Porter: result unions that never reject, bounded reads, deadlines and signals."
---

# Reads

A file has `stat`, `bytes`, `text`, `remove` and `access` where its adapter provides them. Each answers a result union and never rejects.

| Method            | Answers                                                                |
| ----------------- | ---------------------------------------------------------------------- |
| `stat(options)`   | `found` with `metadata`, `missing` or `failed`                         |
| `bytes(options)`  | `found` with a `Uint8Array`, `missing` or `failed`                     |
| `text(options)`   | `found` with the UTF-8 text, `missing` or `failed`                     |
| `remove(options)` | `removed`, `missing` or `failed`                                       |
| `access(options)` | `granted` with a `uri`, `expires` and `release`, `missing` or `failed` |

```ts
const file = porter.storage("drafts").file("notes.json");
const answer = await file.text({ size: { maximum: 65_536 } });

if (answer.status === "found") {
  render(JSON.parse(answer.value));
}
```

## Bounds

`bytes` and `text` always name `size.maximum`. A file larger than that fails with `SIZE_LIMIT`, and an adapter refuses it before loading it where the provider reports sizes. `text` decodes UTF-8 the way `TextDecoder` does, and without it on Hermes.

## Signals and deadlines

Every read takes `signal` and `timeout`. Either ends it at once with `CANCELLED` or `TIMEOUT`, and an answer the provider sends afterwards changes nothing. `porter.dispose()` ends every read in flight with `DISPOSED`.

## Access

`access` answers a URI an image or a player can load, and when it stops working. Call `release` when you are done: it revokes an object URL, and calling it twice is harmless. It never throws: when the adapter's own release fails, the error is rethrown in a microtask for your error reporting, as that of a [listener](diagnostics.md#events). Releasing a signed URL does not revoke it on the server.
