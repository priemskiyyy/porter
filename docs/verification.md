---
description: "What Porter's checks prove and what they do not: unit and conformance tests, mutation tests, lint probes, the packed-consumer check, and the runs no check replaces."
---

# Verification matrix

| What                                           | How it is checked                                                                                                                                                                          |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The core's lifecycle, retries, queue, effects  | Unit tests over the mock storage and the test clock                                                                                                                                        |
| That the guards that matter are tested         | `pnpm test:mutation` removes each one and fails if no test goes red                                                                                                                        |
| Every adapter's contract                       | `testStorageAdapter`, through a real Porter runtime, against each adapter's fake                                                                                                           |
| Adapters against their SDK's types             | `*.contracts.ts` files typecheck the real SDK against each structural type                                                                                                                 |
| The public types                               | Negative type contracts with `@ts-expect-error` on the exact line                                                                                                                          |
| The style and platform rules                   | ESLint, with every rule proven by `scripts/verify-lint-rules.mjs` in both directions                                                                                                       |
| No inferred `any`                              | `scripts/verify-no-any.mjs` over every package's own program                                                                                                                               |
| The bindings                                   | Tests in jsdom and in server rendering for React, Vue, Solid and Svelte                                                                                                                    |
| The devtools panel                             | Tests in jsdom of the panel and of each wrapper against its real binding, reading only diagnostics, with synthetic pointer events for resizing and contrast computed from the style tokens |
| The published packages                         | `pnpm test:package` installs the packed tarballs into a throwaway consumer, typechecks every entry under Bundler and NodeNext, and runs the conformance suite and a write under plain Node |
| The documentation                              | Every snippet compiles against the built packages; links, anchors and metadata are checked                                                                                                 |
| The web examples                               | Unit tests and a Playwright run at 375 and 1280 pixels                                                                                                                                     |
| The fixture server                             | Tests over real HTTP on a free port, including early refusal, bound grants and the caps                                                                                                    |
| The Expo example                               | Typechecked, and bundled for the web. `build:native` bundles it for iOS and Android, by hand                                                                                               |
| The adapters against real servers              | `pnpm test:integration`: S3, Cloud Storage, tus and HTTP in Chromium against versitygw, fake-gcs-server and tusd in Docker, and `testHttpTransport` against a real echo server             |
| The Expo adapter and React Native's XHR on iOS | `pnpm test:device`: both conformance suites in Expo Go on the booted iOS simulator, reporting to a backend on the Mac                                                                      |

## Runs outside the checks

- On 2026-09-30, on the iOS 26.5 simulator (iPhone 17) in Expo Go 57.0.9, `pnpm test:device` passed 55 checks: `expoFileSystem` 16 with bytes and 16 with file URIs, `expoTransport` 11 with bytes and 11 with file URIs, and the XHR form refusal. Its first run, on 2026-09-29, found that a background upload session resends a request whose connection closed unanswered, `PUT` and `POST` alike, and answers with the second response, where a foreground session and React Native's XHR on iOS fail it once with `NETWORK`; and that React Native's `FormData` sends a file part built from a Blob with none of its bytes.
- The OPFS adapter's conformance suite ran against the real origin private file system in Chromium 153.0.8010.12, Firefox 155.0 and WebKit 26.6 (Playwright 1.63's headless builds on macOS; WebKit is not Safari), from a script outside the repository, and passed 16 checks in each. The same script ran writes racing reads, a write against a file whose sync access handle a worker holds, and a page with no storage manager. No check repeats it, and Safari itself never ran.

## What was never run

- No adapter was run against its provider's real backend: the fakes are modelled on named SDK versions, and a fake cannot prove what the real service does.
- Only the iOS simulator ran, never an Android emulator or a physical device. React Native's XHR on Android uses OkHttp, whose default resends a request whose connection dropped unanswered when the host has a second address (run against OkHttp 4.9.2 on a Mac, not on an emulator), which the iOS run could not show. react-native-blob-util never ran on any platform: its Android resend of every failed request and the iOS re-parse of a raw body's path are read from the SDK's source and modelled in a fake, and the Android behavior of Expo (OkHttp retry, a cancel before the task starts, `content://` ranges) is read from source and JVM probes, not run. A key's case and normalization on an iOS device's volume was not checked. `pnpm test:device` covers `expoFileSystem`, `expoTransport` and React Native's XHR there; the React Native Firebase, react-native-blob-util and Amplify adapters, and the React Native paths of memory and Supabase, are proven against fakes and the real SDKs' types only, and the Expo example is bundled, never launched.
- Background execution, app suspension during an upload, and memory use with very large files are not measured.
