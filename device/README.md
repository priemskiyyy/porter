# Device checks

An Expo app that runs Porter's conformance suites in Expo Go on the booted iOS simulator, against a backend on the Mac, and reports what passed. It is separate evidence from the unit tests' fakes, and not part of `pnpm check`.

```sh
pnpm test:device
```

The runner builds the core, the Expo adapter and the XHR transport, starts the device backend from `integration/backend/device.ts` (the echo server on port 4512 and `/device/report` on 4510, with no Docker), starts Metro on a free port, and opens the app in Expo Go with `xcrun simctl openurl`. The app posts its reports to the backend, the runner prints them, and it exits 0 only when every suite passed. It boots, installs and stops nothing on the simulator: boot one with Expo Go installed first. Metro's output goes to `.artifacts/device-metro.log`.

| Suite                           | What runs                                                                                                                            |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `expoFileSystem` with bytes     | `testStorageAdapter` over expo-file-system, a folder of its own per check, with a folder at the key as the file system's own refusal |
| `expoFileSystem` with file URIs | The same, with every source a file in the cache copied natively                                                                      |
| `expoTransport` with bytes      | `testHttpTransport` through Expo's native upload task to the echo server                                                             |
| `expoTransport` with file URIs  | The same, streaming files from the cache                                                                                             |
| `xhrTransport` in React Native  | A form is refused with `UNSUPPORTED` before any request, since React Native's `FormData` sends a file part built in JavaScript empty |

The transport suites share the echo server through `createEchoFixture` from `integration/page`, as the Chromium xhr suite does, so they run one after the other. Metro serves a new port on every run because Expo Go reloads a project only when its URL changes. The simulator reaches the Mac at `localhost`; an Android emulator would need `10.0.2.2`, and no runner for one exists.
