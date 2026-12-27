# @priemskiyyy/porter-http

Signed single-request uploads for Porter: your backend signs a raw or multipart request for every attempt, a transport sends the bytes with progress, and, when you pass `complete`, your backend confirms the file before the write succeeds. It works with any presigned URL: S3, R2, Google Cloud Storage, Azure SAS, Supabase signed uploads or your own server. Credentials never reach the client.

## Installation

```sh
pnpm add @priemskiyyy/porter @priemskiyyy/porter-http @priemskiyyy/porter-xhr
```

## Create a storage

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

Your backend answers `prepare` with `{ request }`, a raw `{ kind: "raw", method, url, headers }` or a form `{ kind: "form", method: "POST", url, headers, fields, file: { field, name } }`, parsed at your API boundary. Reads your backend answers are spread into `operations` beside the write:

```ts
import { http } from "@priemskiyyy/porter-http";
import { xhrTransport } from "@priemskiyyy/porter-xhr";

const base = http({
  transport: xhrTransport(),
  modes: ["create"],
  prepare: (intent, { signal }) => api.uploads.sign(intent, { signal }),
});

export const photos = {
  ...base,
  operations: {
    ...base.operations,
    stat: (key: string, { signal }: { signal: AbortSignal }) =>
      api.files.head(key, { signal }),
  },
};
```

## Options

| Option             | Type                                              | Description                                                                    |
| ------------------ | ------------------------------------------------- | ------------------------------------------------------------------------------ |
| `transport`        | `HttpTransport`                                   | `xhrTransport()` in a browser, `expoTransport()` in Expo                       |
| `modes`            | `WriteMode[]`                                     | The modes your backend enforces; list `create` only if it refuses to overwrite |
| `prepare`          | `(intent, { signal }) => Promise<HttpUploadPlan>` | Signs one request per attempt; throw a `PorterError` to say why it refused     |
| `complete`         | `(receipt, { signal }) => Promise<FileMetadata>`  | Confirms the upload; the write then completes as `application`                 |
| `response.maximum` | `number`                                          | Characters of the response body kept, 65,536 by default; not bytes             |

## Capabilities

| Capability | Support                                                      |
| ---------- | ------------------------------------------------------------ |
| Sources    | The transport's                                              |
| Modes      | What `modes` declares                                        |
| Operations | `write`; any other operation your backend answers, spread in |
| Progress   | The transport's                                              |
| Platforms  | The transport's                                              |

## How a failure is mapped

| Answer                                                                          | Code                      | Effect    |
| ------------------------------------------------------------------------------- | ------------------------- | --------- |
| 401, 403                                                                        | `UNAUTHORIZED`            | `none`    |
| 404                                                                             | `NOT_FOUND`               | `none`    |
| 408                                                                             | `UNAVAILABLE`             | `none`    |
| 409, 412                                                                        | `ALREADY_EXISTS`          | `none`    |
| 413                                                                             | `SIZE_LIMIT`              | `none`    |
| 415                                                                             | `CONTENT_TYPE_REJECTED`   | `none`    |
| 429, with `Retry-After`                                                         | `RATE_LIMITED`            | `none`    |
| 507                                                                             | `QUOTA_EXCEEDED`          | `none`    |
| other 5xx, or a status neither accepted nor refused                             | `UNAVAILABLE`, `PROVIDER` | `unknown` |
| no response                                                                     | `NETWORK`                 | `unknown` |
| the transport failed before sending, with any code but `NETWORK` or `CANCELLED` | its code                  | `none`    |

When `complete` fails, the provider has kept the file: the effect stays `committed`, and only the confirmation is retried, never the upload. Porter retries it when it throws a `PorterError` with `NETWORK`, `RATE_LIMITED` or `UNAVAILABLE`. Any other error, also the `TypeError` of a `fetch` without a connection, fails as `PROVIDER` at once. Map what a later attempt can get past:

```ts
import { PorterError } from "@priemskiyyy/porter";
import type { HttpUploadReceipt } from "@priemskiyyy/porter-http";

export const complete = async (
  receipt: HttpUploadReceipt,
  { signal }: { signal: AbortSignal },
) => {
  try {
    return await api.uploads.confirm(receipt, { signal });
  } catch (error) {
    // `fetch` throws a TypeError when no answer came. A refusal of your backend stays one.
    if (error instanceof TypeError) {
      throw new PorterError({ code: "NETWORK", cause: error });
    }

    throw error;
  }
};
```

## What Porter does not normalize

- Whether your backend's signature expires, and when: the provider enforces it, and the next attempt asks for a new one.
- A 5xx may have kept part of a file on a provider that is not atomic, so it leaves the effect `unknown`.
- A browser may send a request again on its own after a dropped connection, and React Native's OkHttp client does when the host has a second address (see `@priemskiyyy/porter-xhr`). A `create` whose first copy the provider stored can then be refused for its own resend, with a 409 or a 412, and end `ALREADY_EXISTS` with effect `none`.
- The transport follows redirects, and a 301, 302 or 303 can turn a `PUT` or a `POST` into a `GET`, so a 200 from the redirect's target is taken as the upload's if it is in `accepted`. Sign URLs that do not redirect.

## Tests

The adapter runs against an in-process transport fake and the shared conformance suite. The example server exercises it over real HTTP.

## License

MIT
