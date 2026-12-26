# Parcel, a Porter example

Parcel is a small file-sharing inbox for a studio, built to show what each [Porter](../../README.md) upload actually did. Its inbox is the real `@priemskiyyy/porter-http` adapter talking to a bucket and a server simulated in the page, and its studio note is a real `@priemskiyyy/porter-memory` storage. Nothing leaves your browser, and no account or backend is needed.

```sh
pnpm install
pnpm build
pnpm --filter example-react dev
```

The packages are linked from the workspace, so build them first.

## The tour

The page walks through five sections, each with a "Try this" hint:

1. **Send a file to the studio.** Pick one of the samples or a file of your own, as a create or an upsert. Each upload is listed with its progress, its status and a cancel button, and a file appears under **Shared with the studio** once Parcel's server confirmed it. **Latest transfer** answers three facts on their own: were the bytes sent, did the bucket keep them, did Parcel confirm them. Send the same file twice as a create and the bucket itself refuses it. The studio note is saved to the notes storage and read back with `text()`.
2. **Every transfer, as it ended.** Every transfer Porter lists, in both storages, with its attempt and its effect, above a legend of what each status and each effect means. Cancel a slow upload halfway: it ends at once, and the file may be in the bucket, because cancelling never claims a rollback.
3. **Two storages, one contract.** What each storage can do, from Porter's diagnostics: its adapter, its sources and modes, the methods its files have and the ones they do not. The inbox only writes, so its files have no `text()`.
4. **Break the upload.** Slow the network, fill the bucket, or arm a one-shot fault: a rate limit, an expired signature, a dropped connection, a lost answer or a failed confirmation. Each changes the outcome in its own way, and the network log beside the lab shows every request and what came back.
5. **Watch it happen.** The timeline is Porter's diagnostics stream, in words: queued, each attempt and stage, failures with their effect, retries and how each transfer ended, with no key, URL or byte.

**Reset demo** in the header starts over.

## How it fits together

The domain lives in `examples/shared` (the `example-shared` package), which the Vue, Solid and Svelte examples use too. This folder is the React page over it.

| File                                              | Role                                                                                              |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `src/main.tsx`                                    | Creates one Parcel runtime, outside React, and renders it.                                        |
| `../shared/runtime/createParcelRuntime.ts`        | The Porter over the `inbox` and `notes` storages, the bucket, the server, the lab and the log.    |
| `../shared/backend/`                              | The simulated bucket and its transport, Parcel's server that signs and confirms, the network log. |
| `../shared/lab/`                                  | The lab: speed, quota and the one-shot faults it arms.                                            |
| `../shared/formatting/`                           | Every status, effect, fact, fault, error and event in plain words.                                |
| `src/types/Register.d.ts`                         | Registers Parcel's Porter with `@priemskiyyy/porter-react`, so every hook is typed by it.         |
| `src/components/Inbox/`                           | The product: picking a file, the uploads, the shared files and the studio note.                   |
| `src/components/Transfer/`, `Transfers/`          | The latest transfer's three facts, and every transfer with its legend.                            |
| `src/components/Storages/`                        | What each storage can do, read with `useDiagnostics()`.                                           |
| `src/components/Lab/`, `src/components/Timeline/` | The lab and the network log, and the diagnostics timeline.                                        |
| `src/Application.test.tsx`                        | The flows driven through the buttons, with a fresh runtime per test.                              |

Porter's state is read only through `@priemskiyyy/porter-react`: `usePorter`, `useTransfer`, `useTransfers` and `useDiagnostics`. Styling is Tailwind with the `class-variance-authority` recipes in `../shared/ui/styles/`, and icons come from Phosphor.

## Using a real backend

Give the `inbox` storage `xhrTransport()` from `@priemskiyyy/porter-xhr` in place of the simulated bucket's transport, and `prepare` and `complete` callbacks over your own API client that signs and confirms uploads. Nothing else in the page changes.

## Tests

`pnpm test:unit` runs the example's tests in jsdom against the built packages. They create Parcel the way the page does and drive it through the buttons, moving time with fake timers: a healthy upload ends shared with all three facts true, a running one answers not yet, a lost answer leaves the file maybe in the bucket and unconfirmed, cancelling ends an upload at once without claiming the file is gone, a create over a shared file is refused by the bucket and an upsert replaces it, a rate limit is retried, a full bucket keeps nothing, the lab resets, a file of your own is checked before anything is sent, the note is read back, the storages list what their files can do, and the timeline says it all in words.

`pnpm test:examples` builds the packages and drives the built page in Chromium with Playwright (`../parcel.spec.ts`). At 375 and 1280 px wide, an upload ends shared with all three facts and no page errors or horizontal scroll. It also checks that a lost answer leaves the file maybe in the bucket, that cancelling a slow upload halfway says so, and that the timeline tells a rate-limited retry in words. It is not part of `pnpm check`.
