# Parcel fixture server

The backend the Expo example uploads to: a small Node HTTP server that does for real what `examples/shared/backend` simulates inside the web pages. It signs one single-use upload per attempt, stores the bytes in memory as a bucket would, refuses a `create` over an existing file with `If-None-Match`, and confirms only the version it stored. Its answers are exactly what the `http` adapter's `prepare` and `complete` callbacks return, so the app parses them with Zod and passes them on unchanged.

## Run

```sh
pnpm build
pnpm --filter example-server dev
```

It listens on `127.0.0.1:4400`, which the iOS simulator and a web page on the same machine reach; set `PORT` to change the port. Signed URLs start at the address the server listens on, never at the request's `Host` header, which a client chooses. To be reached from elsewhere, set both `LISTEN_HOST` and `PUBLIC_ORIGIN`, the origin the client uses. A phone on your network needs `LISTEN_HOST=0.0.0.0 PUBLIC_ORIGIN=http://192.168.1.20:4400`, with your computer's address, and an Android emulator reaches the computer's loopback at `10.0.2.2`, so it needs `PUBLIC_ORIGIN=http://10.0.2.2:4400`. A `LISTEN_HOST` outside loopback without a `PUBLIC_ORIGIN` does not start. `Ctrl+C` closes it. Everything it stores is lost when it stops.

## Endpoints

| Request                          | Body                                                              | Answer                                                                                                                                                                                                                                       |
| -------------------------------- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /uploads/sign`             | An `HttpUploadIntent`: `{ key, mode, size, contentType, custom }` | 200 `{ request: { kind: "raw", method: "PUT", url, headers } }`, with `If-None-Match: *` signed for a `create`. 400 for an invalid key, 413 for a size over the limit, 429 while too many grants are outstanding.                            |
| `PUT /files/<key>?grant=<token>` | The file's bytes                                                  | 200 with the stored version's `ETag`. 403 for an unknown, spent or expired grant, or one whose key, mode, content type or size differs, 412 when `If-None-Match: *` meets an existing file, 413 over the limit, 507 when the server is full. |
| `POST /uploads/confirm`          | `{ key, etag }`                                                   | 200 with the file's `FileMetadata` when `etag` is the stored version's, 404 when nothing is stored, 409 when another version is.                                                                                                             |
| `GET /files`                     |                                                                   | 200 with the confirmed files, newest first: `{ key, name, size, contentType, confirmed }`.                                                                                                                                                   |

A key has at most 512 characters, and none of its `/`-separated segments is empty, `.` or `..`.

A grant uploads once, within five minutes, and binds what the intent was signed with: the key, the mode, the `Content-Type` the signed headers carry and the `size` when the intent had one. An upload that differs in any of them is 403. The grant is checked from the query and the headers before a byte of the body is read, so a refused upload is answered at once and its connection closes, and a `Content-Length` over the limit is 413 before anything is read. A body sent without a length is compared with the signed size once it has ended. What a grant does not bind: who asks for it, because the server has no authentication, and the bytes themselves, because there is no checksum.

A file holds at most 25 MiB and the server 64 MiB in all, the same limits as the web examples. At most 32 grants are outstanding, and the next `POST /uploads/sign` is 429 until one is spent or expires, and at most 500 files are held, empty ones included: an upload of a new key past that is 507, while replacing a key is not. The size is checked while the body streams: past the limit the server answers 413, reads no further and closes the connection. Every JSON body is parsed with Zod, and a malformed one is 400.

The CORS headers allow any origin, and expose `ETag` so a browser can read it. They are there for local development only, like the rest of this server: it has no authentication, and anyone who reaches the port can sign an upload.

## Tests

`pnpm vitest run --project example-server` starts the server on a free port and drives it over real HTTP: the whole sign, upload and confirm flow, a refused `create`, a replacing `upsert`, spent, expired and misused grants, both size limits, a full server, malformed bodies and keys, the CORS preflight and the order of `GET /files`. Grant expiry moves an injected clock instead of waiting.
