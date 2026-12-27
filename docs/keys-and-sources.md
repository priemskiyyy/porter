---
description: "How keys are built from scopes and segments, which segments are refused, and the three kinds of source a write sends: bytes, Blobs and URIs."
---

# Keys and sources

## Keys

A key is its segments joined with `/`. Each segment is checked when the reference is created, and one that is empty, `.` or `..`, or holds a `/`, `\`, a control character (U+0000 to U+001F and U+007F to U+009F) or an unpaired surrogate throws `PorterError` with `INVALID_KEY`, whose message never repeats the segment. Spaces, case, Unicode and percent signs stay as they are.

```ts
const cover = porter
  .storage("photos")
  .scope("albums", "summer")
  .file("cover.jpg");

console.log(cover.key);
```

A key is an address in the storage, not a path your backend should trust: authorize every key on the server.

A name a user picked can be refused: `a\b.jpg` is a legal file name on macOS and Linux, and an Android content provider may return a display name with a `/`. Derive a key from something you control, such as an id, and keep the display name in `metadata.custom`, unless you have checked the name. `expoFileSystem`, `blobUtilFileSystem` and `opfs` in Safari use the key as a file name, and a case- or normalization-insensitive file system, such as the iOS simulator's or Safari's, makes `A.jpg` and `a.jpg`, or an NFC and an NFD `é`, one file, so a write to one replaces the other. Keep keys case- and normalization-stable there. On Android, Expo cannot make a file whose name has `[`, `]` or `|`.

## Sources

A source describes the bytes a write sends. It reads nothing until the transfer runs.

| Builder                     | Kind    | Size              | Use it for                                            |
| --------------------------- | ------- | ----------------- | ----------------------------------------------------- |
| `source.bytes(view, hints)` | `bytes` | the view's length | bytes in memory; the view is copied once              |
| `source.blob(blob, hints)`  | `blob`  | the Blob's size   | a `File` from an input or a drop                      |
| `source.uri(uri, hints)`    | `uri`   | from the hints    | a React Native file URI, read natively by the adapter |

```ts
import { source } from "@priemskiyyy/porter";

const note = source.bytes(new TextEncoder().encode("Hello"), {
  name: "hello.txt",
  contentType: "text/plain",
});
const photo = source.uri(asset.uri, {
  name: asset.name,
  contentType: asset.mimeType,
  size: asset.size,
});
```

Hints are declarations: Porter never inspects bytes to check a content type. A write's `metadata.contentType` overrides the source's own, and `validation.contentTypes` checks the effective one, so a file with no known type never passes an allow list, not even `*/*`. An empty type counts as none.

The `size` of a `uri` source is a declaration too, and Porter trusts it. A size below the real one passes `validation.size.maximum`, and is not looked at again: only a source with no size is held to the maximum by the bytes its adapter reports. It is also the size your backend is asked to sign, and an S3 multipart upload and a Cloud Storage upload cut the file at it, so the end of the file is missing and the write succeeds. Pass the size the platform gives you for that file, and leave it out when you are not sure of it.

A storage accepts only the kinds its adapter reads, and the type says which: handing a `uri` source to a browser-only storage is a type error.
