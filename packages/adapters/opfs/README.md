# @priemskiyyy/porter-opfs

A durable browser storage for Porter over the origin private file system, through the `navigator.storage` your page already has, so drafts and large files waiting to upload survive a reload. A write goes through `createWritable()`, whose bytes replace the file only when it closes: a crash or a cancel leaves the old file, never half of a new one. A Blob is streamed to disk chunk by chunk, never loaded whole. It is the web counterpart of `expoFileSystem`.

## Installation

```sh
pnpm add @priemskiyyy/porter @priemskiyyy/porter-opfs
```

## Create a storage

```ts
import { Porter } from "@priemskiyyy/porter";
import { opfs } from "@priemskiyyy/porter-opfs";

export const porter = new Porter({
  storages: { drafts: opfs({ sdk: navigator.storage, directory: "drafts" }) },
});
```

## Options

| Option      | Type                 | Description                                                                                    |
| ----------- | -------------------- | ---------------------------------------------------------------------------------------------- |
| `sdk`       | `StorageManagerLike` | `navigator.storage`, which exists only in a secure context                                     |
| `directory` | `string`             | The folder at the root of the origin private file system the storage owns, `porter` by default |

`directory` is one folder name: empty, `.` and `..`, a name holding a slash, a backslash or a control character throw `PorterError` with `INVALID_CONFIGURATION` when the storage is created, where the browser would otherwise refuse each operation with a `TypeError`.

## Capabilities

| Capability | Support                                                                                                                                                                                                                                             |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sources    | `bytes`, `blob` (streamed chunk by chunk); no `uri`, which a browser cannot read without loading it into memory                                                                                                                                     |
| Modes      | `upsert` only                                                                                                                                                                                                                                       |
| Operations | `write`, `stat`, `read`, `remove`, `access` (an object URL of the file that `release` revokes)                                                                                                                                                      |
| Progress   | Per chunk for a Blob, one step for bytes                                                                                                                                                                                                            |
| Platforms  | Pages in a secure context: Chrome 86, Firefox 111 and Safari 26; the file system itself also works in workers, which the adapter has not run in. Safari 15.2 up to 26 has no `createWritable()`, so its writes fail and every other operation works |

A key's segments are folders under `directory` and its last segment is the file; a write creates the folders. `create` is not offered: the file system cannot refuse an existing file atomically, and checking first, then writing, would not enforce it.

A write reports its effect as the file system makes it. The bytes go into the writable, which changes nothing until it closes, so the effect stays `none`; it is `unknown` just before `close()` and `committed` once `close()` resolved. A write to a new key is the one exception: `getFileHandle({ create: true })` creates an empty file before any byte is written, so the effect is `unknown` from that moment on.

## How a failure is mapped

| Situation                                                                             | Code                                                                                          |
| ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| A key that names a folder, or runs through a file                                     | `ALREADY_EXISTS` for a write, before anything is created; `missing` for every other operation |
| A missing folder or file, also at the second look of a `stat`, a read or an `access`  | `missing`, never an error                                                                     |
| `QuotaExceededError`                                                                  | `QUOTA_EXCEEDED`; the writable kept none of the write, and the old file stays                 |
| Any rejection of `getDirectory()`, or no storage manager at all                       | `UNSUPPORTED`, never retried, with the rejection as `cause`                                   |
| `SecurityError` or `NotAllowedError` from any other call                              | `UNSUPPORTED`, never retried                                                                  |
| `NoModificationAllowedError`, or WebKit's `InvalidStateError` from `createWritable()` | `UNAVAILABLE`, retried: a lock held by the app's own sync access handle ends when it closes   |
| No `createWritable()`, as in Safari before 26                                         | `UNSUPPORTED`; nothing falls back to a write that could leave half a file                     |
| A Blob that cannot be read                                                            | `SOURCE_UNREADABLE`, and the writable is discarded                                            |
| A read over its maximum                                                               | `SIZE_LIMIT`, from the file's size before its bytes are read                                  |
| A read whose file a write replaced, twice in a row                                    | `PROVIDER`, with the `NotReadableError` or `AbortError` as `cause`                            |
| A `directory` that is not one folder name                                             | `INVALID_CONFIGURATION`, when the storage is created                                          |
| A folder or file that disappears before a write closed                                | `NOT_FOUND` for a `NotFoundError`; the engines differ, see below                              |
| Any other DOMException                                                                | `PROVIDER`, with the exception as `cause` and none of its text in the message                 |

`getDirectory()` and an undefined `sdk` are `UNSUPPORTED` rather than `UNAVAILABLE`, which Porter retries, because the browser has no origin private file system to open and a retry cannot give it one. `navigator.storage` is `undefined` outside a secure context, and the resulting `TypeError` is the `cause`. The File System Standard rejects `getDirectory()` with `SecurityError` when the Storage Standard gives the document no storage, for an opaque origin or storage the user disabled (section 3), and WebKit 26.6 in a context with a non-persistent store rejected it with `UnknownError`; both are `UNSUPPORTED` now. `NotAllowedError` is the refusal of an access check, which the origin private file system always grants (sections 2.1 and 3), so only a browser withholding storage answers it.

A key that vanishes during a write is handled differently by the engines. Making a writable from a handle whose file was removed re-creates the file in Chromium 153 and answers `NotFoundError` in Firefox 155 and WebKit 26.6, and creating a file in a folder that was removed answers `NotFoundError` in Chromium and `UnknownError`, so `PROVIDER`, in Firefox and WebKit.

## What Porter does not normalize

- Custom metadata and content types: the file system keeps neither, so `custom` comes back empty and `contentType` is the browser's own guess from the file name, or `null` when it has none; never the type you wrote. The engines guess differently: Chromium 153 answers `text/plain` for `.txt`, `application/octet-stream` for `.bin` and nothing for a name without an extension, and WebKit 26.6 answers `application/macbinary` for `.bin`.
- `modified` is the browser's `lastModified`, not a version stamp. WebKit 26.6 truncates it to whole seconds and it can read up to about a second before the clock, so two writes within one second have the same `modified.at`.
- Names: a file or folder name of more than 255 UTF-8 bytes is refused by WebKit 26.6 with `UnknownError`, so `PROVIDER`; treat 255 bytes as the portable limit.
- Keys are file names: WebKit 26.6 is case-insensitive and normalization-insensitive, so `A.txt` and `a.txt` are one file and an NFD name finds an NFC one, and a write to one key replaces the other. Chromium and Firefox keep them apart. Keep keys case- and normalization-stable. (Porter refuses a key segment with an unpaired surrogate itself, which every engine tried renames to U+FFFD.)
- A read racing a write to the same key is not serialized. A write that closes between a read's lookup and its bytes leaves the read's file unreadable in Chromium (`NotReadableError`) and Firefox (`AbortError`), or the key briefly absent in Chromium (`NotFoundError`), so the read asks once more, and answers the new bytes. In a stress run of 1,040 reads racing 80 overwrites of a 4 MiB file, Chromium 153 and Firefox 155 went from 16 and 6 failed or wrongly missing reads to none. WebKit 26.6 raises no error: 40 of 960 reads before this change and 50 of 960 after it returned the bytes of two writes mixed, or zeros, and the adapter cannot tell. Do not read a key while a write to it is running if a torn read matters.
- A `stat` or an `access` racing a write to the same key looks for it once more too, since the key can be absent for that moment. `missing` therefore costs a second lookup, and a key that stays absent for both still answers it. No `stat` or `access` was caught by that moment: in Chromium 159 on Linux, headless, none of 18,000 racing 720 overwrites answered `missing` before this change, and none of 19,000 after it. That it happens is inferred from the reads above. `remove` looks once, so it could answer `missing` for a key that is being replaced.
- A first write to a key creates an empty file before its bytes land. A cancel or a failure before the close can leave it, and the transfer reports `unknown`.
- An `access` URL points at the file as it is when it is used, not as it was when it was granted. It stops working once the key is rewritten or removed: Chromium and Firefox fail the request, and WebKit answers an empty body after a rewrite. Fetch it right away, or `release` it and ask again.
- An `access` URL is a `blob:` URL of the page's own origin, typed by the browser from the file's name. A stored `.html` file that the page navigates to, opens in a frame or in a window runs its script with the page's origin. Use an `access` URI for `img`, `video` and downloads only.
- The browser may evict the origin's storage under pressure unless the page calls `navigator.storage.persist()`. Porter never asks.
- Two tabs or a worker writing the same key are not coordinated beyond the browser's own locks; the last close wins.

## Tests

The adapter runs under Vitest in Node against an in-process fake modelled on the File System Standard (Living Standard of 15 March 2026, sections 2.3.1, 2.3.2, 2.4.2 to 2.4.4, 2.5 and 3), whose writable is a real `WritableStream` that replaces the file on close and discards its buffer on abort, and whose `File` stops being readable once a close replaced its bytes, as in Chromium and Firefox. It passes the shared conformance suite there. The conformance suite also ran by hand against `opfs({ sdk: navigator.storage })` itself, from a script outside the repository, in Chromium 153.0.8010.12, Firefox 155.0 and WebKit 26.6, Playwright 1.63's headless builds on macOS, and passed the 16 checks that apply to an upsert-only storage in each. The same script style also ran writes racing reads (the numbers above), a write against a file whose sync access handle a worker holds, and a page with no storage manager. WebKit here is Playwright's build, not Safari, and it needs a persistent context to have a file system at all. Safari itself, Safari 15.2 to 25, a private window and the adapter inside a worker have not run.

## License

MIT
