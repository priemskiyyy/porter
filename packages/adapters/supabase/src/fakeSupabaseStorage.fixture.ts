import type { SupabaseErrorLike } from "src/types/SupabaseErrorLike";
import type { SupabaseFileApiLike } from "src/types/SupabaseFileApiLike";
import type { SupabaseStorageLike } from "src/types/SupabaseStorageLike";

type Method = "upload" | "download" | "info" | "remove" | "createSignedUrl";

type StoredObject = {
  bytes: Uint8Array<ArrayBuffer>;
  contentType: string;
  metadata: Record<string, string | number>;
  modified: number;
};

export type FakeUpload = {
  path: string;
  body: Blob | Uint8Array;
  options: Parameters<SupabaseFileApiLike["upload"]>[2];
};

/** A StorageApiError: the HTTP status, and the body's statusCode and code. */
export const createApiError = (
  status: number | string,
  statusCode: string | number,
  code?: string,
  message = "The provider's own words",
): SupabaseErrorLike =>
  Object.assign(new Error(message), {
    name: "StorageApiError",
    status,
    statusCode,
    code,
  });

/** A StorageUnknownError: no status, and what fetch rejected with. */
export const createUnknownError = (originalError: Error): SupabaseErrorLike =>
  Object.assign(new Error(originalError.message), {
    name: "StorageUnknownError",
    status: undefined,
    statusCode: undefined,
    originalError,
  });

// The SDK's recursiveToCamel, which info applies to custom keys too.
const camelize = (metadata: StoredObject["metadata"]) =>
  Object.fromEntries(
    Object.entries(metadata).map(([name, value]) => [
      name.replace(/([-_][a-z])/gi, (part) =>
        part.toUpperCase().replace(/[-_]/g, ""),
      ),
      value,
    ]),
  );

// Modelled on @supabase/storage-js 2.117.2: `from(bucket)` builds a
// StorageFileApi and calls nothing; every method answers `{ data, error }`
// and never throws, but for a download whose body breaks off, which rejects
// with what `blob()` of the response rejected with. The Storage API answers HTTP 400 with the real status in
// the body's statusCode: "409" for an upload with `upsert: false` onto an
// existing path, "404" for a missing object. A Blob is sent as a form part
// typed by the Blob, so `contentType` applies to bytes only. `download`
// answers a Blob, `info` camelized keys, `remove` the objects it removed ([]
// for a missing path), and `upload` takes no signal. A browser keeps a
// download for the max-age=3600 every upload is stored with, unless `cache`
// asks to revalidate. `createSignedUrl` round-trips the path through the
// server's decodeURI and the SDK's encodeURI. With `reactNative`, a
// downloaded Blob has no arrayBuffer, as React Native 0.86's has none, and
// FormData sends a Blob part without its bytes.
export const createFakeSupabaseStorage = ({
  beforeAnswer = async () => {},
  reactNative = false,
}: { beforeAnswer?: () => Promise<void>; reactNative?: boolean } = {}) => {
  const objects = new Map<string, StoredObject>();
  const cachedDownloads = new Map<string, StoredObject>();
  const failures = new Map<Method, SupabaseErrorLike>();
  const uploads: FakeUpload[] = [];
  const signals: AbortSignal[] = [];
  const calls: string[] = [];
  let time = 1_760_000_000_000;
  let lost = false;
  let broken: Error | null = null;
  let protectedDeletes = false;

  const readBody = async (body: Blob | Uint8Array, contentType: string) => {
    if (body instanceof Uint8Array) {
      return { bytes: new Uint8Array(body), contentType };
    }

    const bytes = new Uint8Array(await body.arrayBuffer());

    return {
      bytes: reactNative ? new Uint8Array() : bytes,
      contentType: body.type === "" ? "application/octet-stream" : body.type,
    };
  };

  // The server reads x-metadata as base64 of UTF-8 JSON.
  const parseMetadataHeader = (header: string): StoredObject["metadata"] =>
    JSON.parse(
      new TextDecoder().decode(
        Uint8Array.from(atob(header), (char) => char.codePointAt(0) ?? 0),
      ),
    );

  // storage-js sends a bytes body's metadata option as x-metadata through btoa, which corrupts Latin-1 and throws above U+00FF; a Blob's goes in a UTF-8 form field; a header passed in the options overrides both.
  const getSentMetadata = (
    body: Blob | Uint8Array,
    { metadata, headers }: FakeUpload["options"],
  ): StoredObject["metadata"] => {
    if (headers?.["x-metadata"] !== undefined) {
      return parseMetadataHeader(headers["x-metadata"]);
    }

    if (metadata === undefined) {
      return {};
    }

    if (body instanceof Uint8Array) {
      return parseMetadataHeader(btoa(JSON.stringify(metadata)));
    }

    return metadata;
  };

  // A Blob that records when its bytes are read.
  const createBlob = (path: string, stored: StoredObject) => {
    const blob = new Blob([stored.bytes], { type: stored.contentType });
    const read = blob.arrayBuffer.bind(blob);

    if (reactNative) {
      Object.defineProperty(blob, "arrayBuffer", { value: undefined });

      return blob;
    }

    Object.defineProperty(blob, "arrayBuffer", {
      value: () => {
        calls.push(`arrayBuffer:${path}`);

        return read();
      },
    });

    return blob;
  };

  const createFileApi = (bucket: string): SupabaseFileApiLike => {
    const getKey = (path: string) => `${bucket}/${path}`;

    // storage-js puts the path into the URL as it is, and the server reads the URL's own path.
    const getUrlKey = (path: string) => {
      const base = `/storage/v1/object/${bucket}/`;
      const url = new URL(`https://project.supabase.co${base}${path}`);

      return getKey(decodeURIComponent(url.pathname.slice(base.length)));
    };

    const notFound = () => createApiError(400, "404");

    return {
      upload: async (path, body, options) => {
        const metadata = getSentMetadata(body, options);

        calls.push(`upload:${path}`);
        uploads.push({ path, body, options });
        await beforeAnswer();

        const failure = failures.get("upload");

        if (failure !== undefined) {
          return { data: null, error: failure };
        }

        if (!options.upsert && objects.has(getUrlKey(path))) {
          return { data: null, error: createApiError(400, "409") };
        }

        time += 1;
        objects.set(getUrlKey(path), {
          ...(await readBody(body, options.contentType)),
          metadata,
          modified: time,
        });

        if (lost) {
          return {
            data: null,
            error: createUnknownError(new TypeError("Failed to fetch")),
          };
        }

        return { data: { path }, error: null };
      },
      download: async (path, _options, { signal, cache }) => {
        calls.push(`download:${path}`);
        signals.push(signal);

        const failure = failures.get("download");
        const stored = objects.get(getUrlKey(path));

        if (failure !== undefined) {
          return { data: null, error: failure };
        }

        if (stored === undefined) {
          return { data: null, error: notFound() };
        }

        if (broken !== null) {
          throw broken;
        }

        const cached = cachedDownloads.get(getUrlKey(path));

        if (cache !== "no-cache" && cached !== undefined) {
          return { data: createBlob(path, cached), error: null };
        }

        cachedDownloads.set(getUrlKey(path), stored);

        return { data: createBlob(path, stored), error: null };
      },
      info: async (path) => {
        calls.push(`info:${path}`);

        const failure = failures.get("info");
        const stored = objects.get(getUrlKey(path));

        if (failure !== undefined) {
          return { data: null, error: failure };
        }

        if (stored === undefined) {
          return { data: null, error: notFound() };
        }

        return {
          data: {
            size: stored.bytes.length,
            contentType: stored.contentType,
            lastModified: new Date(stored.modified).toISOString(),
            metadata: camelize(stored.metadata),
          },
          error: null,
        };
      },
      remove: async (paths) => {
        calls.push(`remove:${paths.join(",")}`);

        const failure = failures.get("remove");

        if (failure !== undefined) {
          return { data: null, error: failure };
        }

        // A delete policy that refuses is not an error: the list of removed objects is just empty.
        if (protectedDeletes) {
          return { data: [], error: null };
        }

        const removed = paths.flatMap((path) => {
          if (!objects.delete(getKey(path))) {
            return [];
          }

          return [{ name: path }];
        });

        return { data: removed, error: null };
      },
      createSignedUrl: async (path, expiresIn) => {
        calls.push(`createSignedUrl:${path}`);

        const failure = failures.get("createSignedUrl");

        if (failure !== undefined) {
          return { data: null, error: failure };
        }

        if (!objects.has(getUrlKey(path))) {
          return { data: null, error: notFound() };
        }

        return {
          data: {
            signedUrl: encodeURI(
              `https://project.supabase.co/storage/v1/object/sign/${bucket}/${decodeURI(path)}?token=${expiresIn}`,
            ),
          },
          error: null,
        };
      },
    };
  };

  const sdk: SupabaseStorageLike = {
    from: (bucket) => {
      calls.push(`from:${bucket}`);

      return createFileApi(bucket);
    },
  };

  return {
    sdk,
    calls,
    uploads,
    signals,
    /** Makes every later call of `method` answer `error`. */
    fail: (method: Method, error: SupabaseErrorLike) => {
      failures.set(method, error);
    },
    /** Makes every later remove keep its objects and answer an empty list, as row-level security does. */
    protectDeletes: () => {
      protectedDeletes = true;
    },
    /** Makes every later download reject with `error` once the response has begun, as when its body cannot be read. */
    breakBody: (error: Error) => {
      broken = error;
    },
    /** Makes every later upload keep its file while fetch rejects, as when the response is lost. */
    loseAnswer: () => {
      lost = true;
    },
    seed: (
      key: string,
      bytes: Uint8Array,
      {
        contentType = "text/plain",
        metadata = {},
      }: {
        contentType?: string;
        metadata?: StoredObject["metadata"];
      } = {},
    ) => {
      objects.set(key, {
        bytes: new Uint8Array(bytes),
        contentType,
        metadata,
        modified: time,
      });
    },
    object: (key: string) => objects.get(key) ?? null,
    /** The bytes a GET of a signed URL is served, or null when it names no object. */
    openSignedUrl: (signedUrl: string) => {
      const { pathname } = new URL(signedUrl);
      const prefix = "/storage/v1/object/sign/";

      return (
        objects.get(decodeURIComponent(pathname.slice(prefix.length)))?.bytes ??
        null
      );
    },
  };
};
