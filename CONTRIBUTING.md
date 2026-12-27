# Contributing

Use Node 22.18 or newer and the pnpm version in `package.json`. Run `pnpm install --frozen-lockfile`, then `pnpm check` before submitting a change, and read its output. `pnpm check` builds every package and runs the unit tests, and then, side by side, TypeScript 6 and 7, ESLint, the lint-rule probes, the scan for an inferred `any`, Prettier, the compiled documentation snippets, the types of the documentation, the skills and the release metadata. Its last line says whether all of it passed. `pnpm check:release` adds the documentation build and its checks, the packed-consumer check, the example builds and the mutation tests.

## Layout

- `packages/core`: the runtime, published as `@priemskiyyy/porter` with the `./mock` and `./testing` subpaths.
- `packages/react`, `vue`, `solid`, `svelte`: the framework bindings, which hold no logic.
- `packages/devtools`: the panel, reading only `porter.diagnostics`.
- `packages/adapters/*`: one package per provider or transport, published as `@priemskiyyy/porter-<name>`. Packages share nothing privately.
- `examples/*`: Parcel, one small file-sharing inbox shown in every framework the bindings cover, plus Expo and a server.
- `docs/`: the VitePress site.
- `packages/core/skills`: what ships with the package for coding agents, through [TanStack Intent](https://tanstack.com/intent), with its records in `_artifacts/`.
- `evals/`: a small app and a ticket that show whether the skills help.
- `scripts/`: the repository checks. `verify-lint-rules.mjs` lints probes with the real ESLint config and proves every rule in both directions; `verify-no-any.mjs` fails on a name, a type or an answer that is or holds an `any`; `mutate.mjs` plants the mistakes of `mutants.mjs`, one at a time and only in what Vitest loads, and fails if the tests stay green.
- `pnpm lint:canon` runs the rules of Canon, which is a private package of the maintainer: it needs `ASSAY_CANON`, the path of a built checkout, and runs by hand.
- `tools/typescript-7`: the second compiler. Every package compiles on both.

Runtime owners and helpers live in `src/utils/`, shared helpers in `src/utils/common/`, constants in `src/utils/constants/<topic>.ts` as UPPER_SNAKE values, and public types in `src/types/`, one type per file. Internal contracts belong in each folder's `internal/` directory, so `src/types/internal/` holds the types no consumer sees and `src/utils/internal/<topic>/` the machinery no consumer may import. The core's mock storage and test clock live in `src/mock/` and the conformance suite in `src/testing/`. Typecheck-only expectations sit beside their sources as `*.contracts.ts`.

Package roots export the supported public API explicitly, one export per file and no `export *`, and no other file is a barrel. The entry points are `src/index.ts` and the core's `src/mock.ts` and `src/testing.ts`. `src/index.test.ts` pins each entry's runtime names with `Object.keys`.

Every `exports` entry is `types`, then `import`, then `default`, with `import` and `default` on the same ESM file. Every package is version `0.1.0` under the MIT license, and the core has zero runtime dependencies.

## Code

ESLint enforces every rule it can check, and `pnpm test:lint` proves each one with a probe it must reject and, where a rule has exceptions, one it must allow. Change a rule and its probes together.

- **ESLint**: `type` over `interface`, no `enum`, `switch`, `any`, `unknown`, `as` (including `as const`), angle-bracket assertions, non-null `!`, `void` operator, `??=`, `||=`, `&&=`, `readonly` in any form, `export *`, relative imports, re-exports outside the entry points, `.filter().map()` and `.map().filter()`, a ternary as a return value, or a constructor conversion (`Number()`, `String()`, `Boolean()`, `BigInt()`, `Object()`, called or passed as a callback: parse with `Number.parseInt`, format with `toString()`, compare for a boolean); `curly: all`; `no-else-return`; `consistent-type-imports`; no inline ESLint configuration; React Native's missing `AbortSignal` members and Hermes' missing `structuredClone`, `toSorted` and `Object.groupBy`; clock, timer and `Math.random` uses outside the `clock` option; host globals in the core; runtime imports of provider SDKs and test runners in package sources; and the blank-line rule around declarations, blocks and returns.
- **Comments**: none, except a provider quirk or a reason the code cannot say, in one line. Public exports carry a JSDoc of one or two sentences and an `@example`; a field whose contract its name cannot say carries a one-line JSDoc; a constant carries a one-line JSDoc naming the fact it encodes.
- **Code**: early returns and no `else` after a return; exhaustive dispatch closed by `assertUnreachable` or a `satisfies Record<...>` table; helpers named for exactly what they return or do; handlers named `handle*`; arrow functions exported one per file; classes only for stateful owners, with `#private` fields and public members as arrow fields; no default exports; no module-level mutable state; `src/...` imports inside a package; grouped options; published data frozen at runtime. No runtime check for what the contract or the types already guarantee: only what no type can say (ranges, grammar, values from outside) is checked, once, at its boundary.
- **Data**: a lifecycle discriminates on `state`, an answer on `status`, a payload on `kind`. Public discriminant values are lowercase and kebab. Internal state machines use `UPPER_CASE`. Error codes are UPPER_SNAKE. Published data uses `T | null`; inputs use optional fields typed `?: T | undefined`. Time is epoch milliseconds, a deadline is `{ at }`, and durations are milliseconds. Types carry no `readonly`.
- **Prose**: no em dashes anywhere, no agent names, no generated-by footers or attribution trailers.

Porter never throws into its host at runtime. The only synchronous throws are `PorterError` with `INVALID_CONFIGURATION` for options that cannot work and `INVALID_KEY` for a key segment. A transfer settles with a terminal state, `transfer.result` never rejects, and every other operation answers a result union.

## Adapters

A storage adapter is a plain `{ name, native, operations }`. Each operation is optional, and a file reference has exactly the methods its adapter provides. A write operation is `{ sources, modes, createSession }`, and a session's `run` is called once per attempt until one resolves with the commit. A transport runs `testHttpTransport`, and a storage `testStorageAdapter`, both from `@priemskiyyy/porter/testing`. The rules:

1. **The factory is cold.** Creating the adapter reads nothing, subscribes to nothing and calls nothing. It may run at module scope.
2. **Take what the application set up.** An SDK adapter's option is `sdk`, typed structurally as `<Name>Like`, naming only what the adapter calls. A backend adapter takes a `transport` and callbacks that answer parsed data. Never import the provider at runtime, never initialize, configure or close it. A typecheck-only `<name>.contracts.ts` proves the real SDK fits the structural type, that `native` keeps the real type, and refuses a wrong object with `@ts-expect-error`.
3. **List only what the provider enforces.** A mode is listed only when the provider refuses the write itself: `create` needs the provider to reject an existing file. Never simulate a conditional write with a read followed by an unconditional one. A source kind is listed only when the adapter reads it without loading a file URI into JavaScript memory.
4. **Report the effect honestly.** Call `effect("unknown")` before the first byte that could change the destination leaves, and `effect("none")` again when the provider answered that it kept nothing. The commit is `run` resolving: answer `{ metadata }` once the provider acknowledged the write, never before. Honor an aborted signal before anything leaves.
5. **Throw a `PorterError` whose code says what happened.** Map the provider's refusals to their codes, keep the provider's error as `cause`, and put no provider text in the message. `NETWORK`, `RATE_LIMITED` and `UNAVAILABLE` are the codes Porter retries.
6. **Leave the commit to Porter.** Porter never calls `run` again once it resolved. A confirmation your backend makes after the commit goes in the answer's `confirm`, which Porter runs as the finalizing stage and retries alone, so no adapter sends a file twice. State a session keeps across attempts is for resuming: a resumable protocol resumes the same upload.
7. **Silence after the end.** A session's `dispose` releases what it holds. Porter ignores every callback made after an attempt ended.
8. **Types before runtime checks.** What the types enforce is not checked again at runtime.

Every adapter package has this layout:

```text
packages/adapters/<name>/
  LICENSE  README.md  package.json  tsconfig.json  tsdown.config.ts
  src/index.ts                     the factory and the public types, nothing else
  src/<factory>.ts                 the factory; every helper with logic lives in src/utils/
  src/<factory>.test.ts            mapping, modes, effects, errors, coldness, cancellation
  src/<factory>.contracts.ts       typecheck only, against the real SDK
  src/conformance.test.ts          testStorageAdapter from @priemskiyyy/porter/testing
  src/index.test.ts                expect(Object.keys(api)).toEqual([...])
  src/fake<Sdk>.fixture.ts         an in-process fake modelled on a named SDK version
  src/types/<Name>Options.ts
  src/types/<Name>Like.ts
  src/types/<Name>Storage.ts
  src/utils/constants/<topic>.ts   provider names and fixed values, UPPER_SNAKE, each with a one-line JSDoc
  src/utils/<helper>.ts            one arrow per file, named for what it returns or does
```

Its `package.json` has no `dependencies`: the core is a peer at `>=0.1.0-0 <0.2.0-0` plus a `workspace:*` dev dependency, and the provider SDK is an optional peer with a major-version range, pinned exactly only as a root dev dependency. It sets `sideEffects: false`. Its README has, in order: `# @priemskiyyy/porter-<name>`, one paragraph, Installation, Create a storage, Options (table), Capabilities (table: sources, modes, operations, progress, platforms), How a failure is mapped (table), What Porter does not normalize, Tests (what ran and what did not), License.

## Testing

`pnpm test:unit` runs one Vitest project per package, each with a `src` alias onto its own source. Every folder under `packages/adapters` with a `package.json` is a project without being listed. Adapter and binding tests import the core by its package name, so run `pnpm build` first.

A new test is watched failing once before it is trusted. When the implementation came first, break it on purpose and confirm the test goes red, or add a mistake to `scripts/mutants.mjs`. A bare `toHaveBeenCalled()` is not an assertion; assert the calls with their arguments. A `@ts-expect-error <reason>` suppresses only the next line, so it sits on the line where the error is reported, and a negative case counts only when the whole file compiles. Never assert through a call that returns `any` (`Reflect.apply`, `JSON.parse`); call directly with `@ts-expect-error <reason>`. A fake that does not implement the behavior under test makes that test vacuous. Device tests are separate evidence and are never replaced by a fake.

`packages/core/src/laws` holds the promises of the docs as laws, each with its page, over a server that keeps its own truth. `orders.test.ts` plays every short order against them, also with one thing more inside of each callback; `races.tear.ts` plays long random ones and shortens what fails, and needs [Bun](https://bun.sh); `retries.oracle.property.test.ts` compares one write with the page about retries, written as one loop. A law comes from the docs and never from the code, and it has to fail on a planted mistake before it counts. When a law breaks, play the shortest story by hand first: the world may be wrong, and not Porter.

`pnpm attack` runs all of it at length together with the mutation tests, and `nightly.yml` runs the same command every night. `pnpm attack orders` runs one part, and a race that broke prints the seed that plays it again.

## Skills

`packages/core/skills` teaches a coding agent to use Porter and to write an adapter. `pnpm lint:skills` validates them, and `pnpm verify:snippets` compiles their examples. A change of a behavior that a skill describes updates the skill in the same commit. Then `pnpm exec intent maintainer review --updated "<what changed>"`, or `--unchanged "<why>"`, records the outcome, as the last commit, since a later change opens it again. Pull requests are squashed, so give it `--base` with a commit of `main`: it cannot find one that the squash dropped.

`node evals/run.mjs prepare <folder>` makes the app of the ticket for an agent, with `--without-skills` for the comparison, and `node evals/run.mjs grade <folder>` runs the tests that the agent never saw. Put the folder outside of this repository. `pnpm test:evals` proves that the ticket can be solved and that the app does not solve it by itself.

## Documentation

Every page on the VitePress site has a frontmatter `description`, one `h1`, relative links and snippets that compile. No em dashes, no agent names and no generated-by footers anywhere in the repository, including commit messages and changelog entries.
