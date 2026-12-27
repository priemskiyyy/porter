---
description: "Every PorterError code: what it means, whether it is thrown or answered, and whether Porter retries it."
---

# Errors

A `PorterError` has a `code`, a message of Porter's own, and the provider's error as `cause` when there was one. Only `INVALID_CONFIGURATION` and `INVALID_KEY` are ever thrown by Porter's methods; every other code arrives in a transfer's state or an operation's answer, and none of those methods rejects. A value an adapter throws that is not a `PorterError` becomes `PROVIDER`, and an `Error` is kept as its `cause`. Two things still reach your host's error reporting, each rethrown in a microtask: an error thrown by a listener you subscribed, after every other listener has run, and the error of an adapter's `release` that throws or rejects.

| Code                    | Means                                                                                                                    | Retried |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------ | ------- |
| `INVALID_CONFIGURATION` | Options that cannot work, an unknown storage, a hook outside its provider; thrown                                        | no      |
| `INVALID_KEY`           | A key segment that is empty, a dot segment, or holds a separator or a control character or an unpaired surrogate; thrown | no      |
| `UNSUPPORTED`           | The storage cannot do this, including a mode or source kind it did not declare                                           | no      |
| `SIZE_LIMIT`            | Larger than the validation or the provider allows                                                                        | no      |
| `CONTENT_TYPE_REJECTED` | A content type outside the allow list or the provider's                                                                  | no      |
| `SOURCE_UNREADABLE`     | The source could not be read                                                                                             | no      |
| `NOT_FOUND`             | The provider found no such file or container                                                                             | no      |
| `ALREADY_EXISTS`        | `create` over an existing file                                                                                           | no      |
| `UNAUTHORIZED`          | The provider refused the credentials or the permission                                                                   | no      |
| `QUOTA_EXCEEDED`        | The storage is full                                                                                                      | no      |
| `RATE_LIMITED`          | The provider asked to slow down; `retryAfter` when it said how long                                                      | yes     |
| `NETWORK`               | No response arrived                                                                                                      | yes     |
| `UNAVAILABLE`           | The provider is unavailable for now                                                                                      | yes     |
| `TIMEOUT`               | The operation's own deadline passed                                                                                      | no      |
| `CANCELLED`             | The operation's signal aborted                                                                                           | no      |
| `PROVIDER`              | Any other provider failure; see `cause`                                                                                  | no      |
| `QUEUE_FULL`            | Too many writes are waiting                                                                                              | no      |
| `DISPOSED`              | The Porter was disposed                                                                                                  | no      |

A retryable code is replayed only when the effect allows it: see [retries and cancellation](retries-and-cancellation.md).
