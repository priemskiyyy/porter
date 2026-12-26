---
description: "The model behind Porter: storages over adapters, file references, transfers with one terminal state, effects, and the three facts of a completed upload."
---

# The model

## A Porter owns storages

One `Porter` per application or signed-in account owns named storages, a queue and a list of transfers. Constructing it performs no I/O. Dispose it when the account signs out; a disposed Porter admits nothing, and a new account gets a new one.

## An adapter translates one provider

A storage is an adapter: a plain object with a `name`, the `native` SDK or client you passed in, and `operations`. Each operation is optional, and the types follow: a file in an upload-only storage has no `bytes()`. The core never branches on which adapter it holds.

## A file reference is an address

`porter.storage("photos").scope("albums").file("cat.jpg")` is an address, cheap to create, that performs no I/O and may name a file that does not exist. A scope is a key prefix, not a permission.

## A transfer is one write

`write()` returns a transfer at once. It is queued, runs one or more attempts, and ends exactly once: succeeded, failed or cancelled. Its state is a frozen snapshot that keeps its identity until something changes, and `transfer.result` resolves with the terminal snapshot.

## The effect is what the destination may have seen

| Effect      | Means                                                                                |
| ----------- | ------------------------------------------------------------------------------------ |
| `none`      | No byte that could change the destination left, or the provider said it kept nothing |
| `unknown`   | Bytes may have arrived, and nothing confirmed or ruled out a commit                  |
| `committed` | The provider acknowledged the write                                                  |

Retrying and cancelling both read the effect. A commit is never taken back.

## Three facts

A finished upload answers three questions separately:

1. **Were the bytes sent?** `progress.transferred` reached `progress.total`.
2. **Did the provider keep them?** The effect is `committed`.
3. **Did your backend confirm them?** `result.completion` is `application`.

The second never implies the third: a presigned upload the provider accepted is not yet a file your backend knows about.
