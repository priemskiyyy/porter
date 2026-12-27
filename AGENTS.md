# Agent guide

Porter is a typed runtime for file transfers: one API over the storage a
backend already has, with one adapter for each provider or transport. Before
changing code, read `CONTRIBUTING.md` for the layout, the style and the adapter
rules, `docs/internals/architecture.md` for the owners and the invariants, and
the tests beside the file you touch. Where this file and `CONTRIBUTING.md`
differ, `CONTRIBUTING.md` wins.

- The model: one `Porter` owns named storages, a queue and a list of transfers.
  The core owns admission, attempts, retries, deadlines, the effect, the commit
  and the diagnostics. An adapter maps one provider and nothing more, and the
  core never branches on an adapter's name. The bindings hold no logic.
- Sent, stored and confirmed are three facts. Never report one as another. A
  transfer may say less than the server knows, and never more: `none` is a
  promise that nothing can have been stored, so in doubt the effect is
  `unknown`.
- Nothing writes over a file without being asked. A mode is listed only when
  the provider refuses the write itself, and a `create` whose bytes may have
  arrived is never sent again.
- A transfer ends once. Whatever answers after that changes nothing, and a stop
  is never undone.
- SDKs are injected by the application and typed structurally, so no package
  imports one. A fake is modelled on a named version of its SDK: read that
  source in `node_modules`, the native code too, before you change either.
- A key, a file name, a content type and metadata are text from outside. Ask of
  each place where one becomes a URL, a header or a path whether it can become
  something else.
- Porter never throws into its host at runtime. Only `INVALID_CONFIGURATION`
  and `INVALID_KEY` are thrown.
- A public name, type or answer changes only when the owner says so, also to
  fix a bug. Write the question down, with what you recommend.
- Style: ESLint enforces what it can, and no inline comment can switch a rule
  off. The ones that are easy to miss: no `as`, no `unknown`, no `readonly`, no
  `switch`, no ternary as a return value, no logical assignment, no `void`,
  `src/...` imports, time only from the Porter's clock, and nothing that Hermes
  lacks.
- Watch a new test fail before you trust it. When the implementation came
  first, break it on purpose. A mistake worth remembering goes into
  `scripts/mutants.mjs`.
- `packages/core/src/laws` plays the promises of the docs against a server that
  keeps its own truth. Run `pnpm attack orders` after a change of the core.
- Before you call something a fix, ask what it takes away: while the server
  stays broken, when a listener writes again at every failure, and with two
  writes at once. Count the requests and the bytes.
- `docs/verification.md` says what ran where. Move a line only when it really
  ran, and never call a fake or a simulator a device.
- Use plain punctuation and no em dashes in code, comments, prose and commit
  messages.
- Verify with `pnpm check`. Do not commit, push or publish unless asked, and
  never add an attribution trailer or footer anywhere.
