# Getting help

Start with [getting started](docs/getting-started.md), [the mental model](docs/mental-model.md) and [choosing an adapter](docs/adapters.md). Each adapter has its own README under [packages/adapters](packages/adapters), and the [devtools](docs/devtools.md) show what happened to every transfer.

For a bug report, include:

- The smallest example that reproduces the issue, ideally over the mock storage from `@priemskiyyy/porter/mock`.
- Porter, adapter, provider SDK, framework and runtime versions, and the platform: browser, Node, React Native or Expo.
- The storages and the write options involved: the mode, the source kind, `validation`, `timeout`, and the Porter's `limits` and `retry`.
- The transfer's terminal state: its status, `effect`, `attempt`, and the `code` of its error.
- The `porter.diagnostics` events around it, or the devtools timeline.
- Whether it happened before the bytes left, while they were sent, or while your backend confirmed them.

Use [GitHub issues](https://github.com/priemskiyyy/porter/issues) for reproducible bugs and feature requests. Report a security issue privately instead, as [SECURITY.md](SECURITY.md) describes. Remove signed URLs, tokens, keys and personal data from examples and logs. Diagnostics carry no key, URL, header or byte, so they are safe to share as they are.

If a file reached a provider but looks wrong there, check first whether the provider's own SDK or API produces the same result without Porter. Storage rules, CDN caching and quotas are the provider's.

See [CONTRIBUTING.md](CONTRIBUTING.md) to run the test suites or propose a change.
