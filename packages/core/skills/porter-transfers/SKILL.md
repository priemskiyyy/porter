---
name: porter-transfers
description: "Use when an app uploads, writes or reads files with @priemskiyyy/porter: creating the Porter and its storages, choosing create or upsert, showing progress and the outcome of a transfer, telling a user whether a file was saved after a failure or a cancel, retrying, confirming an upload with your backend, uploading a file URI from React Native, or testing any of it. Not for writing an adapter for a provider Porter has no package for (write-adapter)."
metadata:
  purpose: "Teach how to keep the three facts of an upload apart, sent, stored and confirmed, so an app never says that a file is saved, or lost, when nobody knows."
  type: core
  library: "@priemskiyyy/porter"
  library_version: "0.1.0"
sources:
  - src/utils/Porter.ts
  - src/utils/internal/transfers/TransferExecution.ts
  - src/types/TransferState.ts
  - priemskiyyy/porter:docs/mental-model.md
  - priemskiyyy/porter:docs/transfers.md
  - priemskiyyy/porter:docs/retries-and-cancellation.md
  - priemskiyyy/porter:docs/reads.md
  - priemskiyyy/porter:docs/testing.md
---

# Transfers with Porter

One `Porter` for each application or signed-in account owns named storages, a queue and a list of transfers. A write returns a transfer at once, and it runs whether or not anybody watches it.

## Rules

- Create one Porter outside of components. `dispose()` it when the account signs out, and create a new one for the next account.
- `transfer.result` resolves once and never rejects. Branch on `status`, and never wrap it in `try` and `catch`.
- Read `effect` before you tell anybody that a file was or was not saved. A `failed` or `cancelled` transfer with `effect: "unknown"` may have stored the file.
- `succeeded` with `completion: "provider"` says that the provider has the bytes. Only `"application"` says that your backend confirmed them.
- Porter repeats a failed `complete` alone, and only when it throws a `PorterError` with `NETWORK`, `RATE_LIMITED` or `UNAVAILABLE`. A plain error of your API client ends the transfer `failed` with effect `committed`.
- Let Porter retry. Never write again from a listener that hears of a failure.
- Set `timeout`. There is none by default, and a provider that never answers keeps a transfer running.

## Setup

Your backend signs each request, so no credential reaches the client:

```ts
import { Porter } from "@priemskiyyy/porter";
import { http } from "@priemskiyyy/porter-http";
import { xhrTransport } from "@priemskiyyy/porter-xhr";

export const porter = new Porter({
  storages: {
    photos: http({
      transport: xhrTransport(),
      modes: ["create"],
      prepare: (intent, { signal }) => api.uploads.sign(intent, { signal }),
      complete: (receipt, { signal }) =>
        api.uploads.confirm(receipt, { signal }),
    }),
  },
});
```

- `prepare` runs again for each attempt, so a signature that ran out is replaced by a new one.
- `complete` is what turns "the provider has it" into "your backend knows". Without it a write ends as `provider`.
- List `create` only when your backend signs requests that the provider refuses for an existing file. Porter never checks first and writes afterwards.
- The backend decides the key's place from the session, not from the key alone: it is text from the client.

## Write and tell the truth about it

```ts
import { source } from "@priemskiyyy/porter";

const transfer = porter
  .storage("photos")
  .scope("albums", albumId)
  .file(photoId)
  .write(source.blob(picked), {
    mode: "create",
    timeout: 120_000,
    validation: { size: { maximum: 20_000_000 }, contentTypes: ["image/*"] },
  });

const outcome = await transfer.result;

if (outcome.status === "succeeded") {
  render("Saved.");
} else if (outcome.effect === "none") {
  render("Not saved.");
} else if (outcome.effect === "committed") {
  render("Uploaded, but your account does not show it yet.");
} else {
  render("This may have been saved. Checking...");
}
```

| `effect`    | What you may say                                                                                                                    |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `none`      | Nothing was stored                                                                                                                  |
| `unknown`   | Nobody knows. Ask with `stat()` or your backend, or write again with `upsert`                                                       |
| `committed` | The provider has the file, also when the transfer `failed` or was `cancelled` later: your backend's confirmation is what is missing |

- `cancel()` and `dispose()` end a transfer at once and take nothing back. A cancelled upload with `unknown` may be there.
- A `create` whose answer was lost ends `failed` with `unknown`, and Porter does not send it again. A second `create` of the same key may then fail `ALREADY_EXISTS` because of the first one: that is your own file, so check before you tell the user that the name is taken.
- `mode: "upsert"` replaces whatever is there and may be sent more than once. Use it for a key that only this write owns.

## Show progress

```ts
const stop = transfer.state.subscribe(() => {
  const state = transfer.state.get();

  if (state.status === "retrying") {
    render(`Trying again: ${state.error.code}`);

    return;
  }

  const { transferred, total } = state.progress;

  render(
    total === null ? `${transferred} bytes` : `${transferred} of ${total}`,
  );
});
```

- 100% says that the bytes left. While `state.stage` is `"finalizing"` your backend is being asked, so say "finishing" and not "saved".
- In React, Vue, Solid and Svelte use `useTransfer(transfer)` and `useTransfers()` of the binding instead of a subscription of your own. `porter.transfers` holds what runs and the last 50 that ended, so a screen that comes back finds its uploads.

## Retry

Porter tries three times by default, only after `NETWORK`, `RATE_LIMITED` and `UNAVAILABLE`, and only where sending again is safe. After that it is up to a person:

```ts
import { source } from "@priemskiyyy/porter";

export const upload = (file: File, photoId: string) =>
  porter
    .storage("photos")
    .file(photoId)
    .write(source.blob(file), { mode: "create", timeout: 120_000 });
```

Call it again from a button. A listener that writes at every failure sends the bytes for as long as the server is down, and after a refusal that needs no server (`QUEUE_FULL`, `SIZE_LIMIT`, `DISPOSED`) it never lets the page do anything else.

## Read

```ts
const answer = await porter
  .storage("drafts")
  .file("cover.jpg")
  .access({ timeout: 10_000 });

if (answer.status === "granted") {
  render(answer.uri);
  answer.release();
}
```

Every read answers `found`, `granted`, `removed`, `missing` or `failed`, and never rejects. `bytes` and `text` need `size.maximum`. Call `release` when the image is gone, or an object URL keeps its file in memory.

## React Native

- Upload a file from the picker as `source.uri(asset.uri, { name, contentType, size })` through `expoTransport` or `blobUtilTransport`. Never read it into a `Uint8Array` first.
- Pass the picker's `size`. With it Porter holds the size limit before anything is sent, and can tell an empty file from one that a cloud drive did not hand over. Porter trusts it: a size below the real one passes the limit, and an upload in parts ends there and still succeeds. Leave it out when you are not sure.

## Test

```ts
import { Porter, source } from "@priemskiyyy/porter";
import { createMockStorage, createTestClock } from "@priemskiyyy/porter/mock";

const { storage, control } = createMockStorage();
const clock = createTestClock();
const tested = new Porter({ storages: { photos: storage }, clock });

// The answer is lost after the bytes left.
control.script({ outcome: "fail", code: "NETWORK", effect: "unknown" });

const lost = await tested
  .storage("photos")
  .file("cat.jpg")
  .write(source.bytes(new Uint8Array([1])), { mode: "create" }).result;
```

Test the words for `failed` with each of the three effects, and for `cancelled` with `unknown`. An attempt starts on a later turn, so wait for one before `clock.advance()`.

## Common mistakes

### Calling a cancelled or failed upload "not saved"

Wrong:

```ts
if (outcome.status === "cancelled") {
  render("Upload cancelled, nothing was saved.");
}
```

Right:

```ts
if (outcome.status === "cancelled") {
  render(
    outcome.effect === "none"
      ? "Upload cancelled."
      : "Upload cancelled, but the file may have been saved.",
  );
}
```

The bytes may have arrived before the stop. Source: docs/mental-model.md, "The effect is what the destination may have seen".

### Showing the file as soon as the bytes are there

`progress.transferred === progress.total` and `completion: "provider"` do not say that your backend lists the file. Add `complete`, and wait for `completion: "application"`. Source: docs/mental-model.md, "Three facts".

### A new Porter in a component

Each one has its own queue and list, so the concurrency limit does not hold and a remount loses the uploads. Source: docs/mental-model.md, "A Porter owns storages".

### A key from the file's name

`file()` throws `INVALID_KEY` for a name with `/`, `..` or a control character, and two people have an `image.jpg`. Use an id, and keep the name as metadata. Source: docs/getting-started.md, "Write a file".
