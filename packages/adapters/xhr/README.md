# @priemskiyyy/porter-xhr

An XMLHttpRequest transport for Porter's HTTP adapters: the one browser API that reports upload progress, and React Native's as well. It sends bytes and Blobs, whole or one byte range at a time, as a raw body or a multipart form.

## Installation

```sh
pnpm add @priemskiyyy/porter @priemskiyyy/porter-http @priemskiyyy/porter-xhr
```

## Create a storage

```ts
import { Porter } from "@priemskiyyy/porter";
import { http } from "@priemskiyyy/porter-http";
import { xhrTransport } from "@priemskiyyy/porter-xhr";

export const uploads = new Porter({
  storages: {
    photos: http({
      transport: xhrTransport(),
      modes: ["upsert"],
      prepare: (intent, { signal }) => api.uploads.sign(intent, { signal }),
    }),
  },
});
```

## Options

| Option   | Type                       | Description                                                 |
| -------- | -------------------------- | ----------------------------------------------------------- |
| `create` | `() => XMLHttpRequestLike` | Where requests come from, `new XMLHttpRequest()` by default |

## Capabilities

| Capability | Support                                                                                        |
| ---------- | ---------------------------------------------------------------------------------------------- |
| Sources    | `bytes`, `blob`; a React Native file URI goes through `expoTransport` instead                  |
| Bodies     | Raw `PUT` or `POST`, and multipart forms whose file part carries the effective content type    |
| Ranges     | Yes, by `subarray` or `Blob.slice`, for multipart uploads                                      |
| Progress   | Upload progress events, with no total when the length is not computable                        |
| Platforms  | Browsers, and React Native for raw bodies; a form in React Native goes through `expoTransport` |

## How a failure is mapped

| Situation                                                                            | Code                                                 |
| ------------------------------------------------------------------------------------ | ---------------------------------------------------- |
| A signed header a browser refuses to set, or one `setRequestHeader` throws on        | `UNSUPPORTED`, before any request                    |
| A form in React Native, whose `FormData` sends a file part built in JavaScript empty | `UNSUPPORTED`, before any request                    |
| No response: an error or a timeout event, or a `load` event with status 0            | `NETWORK`                                            |
| The signal aborted                                                                   | `CANCELLED`                                          |
| Any response, whatever its status                                                    | answered to the adapter, which decides what it means |

## What Porter does not normalize

- The browser follows redirects on its own and hides response headers CORS does not expose, such as an S3 `ETag` without `ExposeHeaders`. A redirect that turns a `PUT` or a `POST` into a `GET` (a 301, 302 or 303 in OkHttp, React Native's Android client, run at 4.9.2; a 303, or a 301 or 302 for a `POST`, per the Fetch standard for browsers) reaches the transport as the target page's answer, and the `http` adapter would take its 200 as the upload's. A 307 or 308 resends the body. The transport does not compare `responseURL`, because those redirects are legitimate.
- The whole response is buffered before the transport keeps its first `response.maximum` characters (as `String.length` counts them, so text beyond ASCII can be more bytes), and a response that runs past it is not aborted, so a server that streams without end is read in full. `xhr.timeout` is never set: a server that accepts the request and never answers holds the transfer until the write's own `timeout`. The `timeout` listener stays because React Native reports its native timeout as that event.
- A browser may send a request again on its own when the connection dropped before an answer (a server that read a `PUT` and closed the socket saw it twice from Chromium, ten times from Firefox and once from WebKit). A write whose answer was lost can therefore see its own copy refused: a `create` ends `ALREADY_EXISTS` with effect `none` for an object it stored. The transport cannot prevent the resend. React Native's OkHttp client does the same when the host has a second address (run at OkHttp 4.9.2).
- The transport listens to upload progress, and in Chromium, Firefox and WebKit that makes a cross-origin request that would otherwise be simple, such as a form `POST`, preflighted. A target that does not answer `OPTIONS` then fails with `NETWORK`.
- `loaded` counts bytes handed to the network, not bytes the server received. A body of no bytes reports no progress, and a form's total includes its framing.
- React Native on iOS: `xhr.abort()` before the native layer has returned the request's id does not cancel the native request (according to React Native's source), so a cancel in the first moments, which last long for a large `bytes` source converted to base64 in JavaScript, may leave the upload running. Android is not affected. No device test ran.
- React Native has no forbidden header list, its `setRequestHeader` accepts a value a browser would throw on, and its `getAllResponseHeaders()` can answer `null`, which reads as no headers (all according to its source). A raw body with no content type is sent as `application/octet-stream` there, because its Android networking module never sends one without a Content-Type (according to its source).
- `X-HTTP-Method`, `X-HTTP-Method-Override` and `X-Method-Override` are refused only when their value names CONNECT, TRACE or TRACK, as Fetch does. A signed `User-Agent` is dropped by Chromium and sent by Firefox and WebKit.

## Tests

The transport runs against an in-process fake modelled on the WHATWG XMLHttpRequest standard, with no progress for an empty body, the errors `setRequestHeader` throws, Firefox's `load` with status 0, a null header string, and React Native Android's refusal of a typed-array body without a Content-Type. Over it, the transport passes the shared transport conformance suite, `testHttpTransport` from `@priemskiyyy/porter/testing`, with bytes and with Blobs. The repository's integration suite runs it in Chromium against a real echo server.

## License

MIT
