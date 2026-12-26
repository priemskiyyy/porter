---
description: "Porter's security model: credentials stay with your backend or SDK, keys are addresses not permissions, validation runs in the client, and diagnostics carry no key, URL, header or byte."
---

# Security

- **No credential in Porter.** The HTTP and S3 adapters ask your backend to sign every request, and the SDK adapters use the session your application created. Porter never stores a token.
- **A key is an address.** A segment that is empty, a dot segment, or holds a separator, a control character or an unpaired surrogate throws `INVALID_KEY`, but a scope is a prefix, not a permission. Authorize every key on the server, and let your provider's rules decide who may write where.
- **Validation runs in the client.** `validation.size` and `validation.contentTypes` refuse a write before it starts, for your users' sake. They stop nobody who bypasses your page, and the declared content type is not the bytes. Enforce type and size on the server as well: sign the `Content-Length` and allow-list the content type, or use a POST policy with `content-length-range`, and never sign a content type the client chose without checking it.
- **Signed requests stay what your backend signed.** The XHR transport refuses a signed header a browser cannot send, before any byte leaves, instead of sending the request without it.
- **The upload plan comes from your backend, and is trusted.** The HTTP, S3 and GCS adapters send to the URL, with the method and headers, your backend answered. Porter does not restrict the scheme or the host. React Native's `XMLHttpRequest` answers a `file:` URL by reading the local file, so a plan from a backend you do not control could put a local file's content into the response your `complete` callback receives. Serve plans only from your own authenticated backend, and refuse a URL that is not `https:` there.
- **Diagnostics are safe to log.** Snapshots and events name storages and transfers by id and carry error codes. They never carry a key, a file name, a URL, a header, a provider message, a metadata value or a byte.
- **Errors keep provider text out.** A `PorterError`'s message is Porter's own and never repeats a key segment; it can name the content type a validation refused. The provider's error is its `cause`, for your logs only, and it can hold a URL or a provider message: log the chain deliberately.
- **`access()` URIs are for media and downloads.** The `blob:` URL the memory and OPFS storages answer is same-origin with your application. Use it for `img`, `video` and download links, and never navigate to it, open it in a frame or a window: a stored `text/html` file would run with your application's privileges.
- **The conformance suite writes and removes fixed keys.** Run `testStorageAdapter` against an isolated project or bucket of its own, never one that holds real files.

Report a vulnerability privately, as the repository's security policy describes.
