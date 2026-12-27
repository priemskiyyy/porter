import type { AmplifyBucket } from "src/types/AmplifyBucket";
import type { AmplifyPath } from "src/types/AmplifyPath";
import type { AmplifyStorageLike } from "src/types/AmplifyStorageLike";
import type { AmplifyTaskLike } from "src/types/AmplifyTaskLike";

type UploadInput = Parameters<AmplifyStorageLike["uploadData"]>[0];

type StoredObject = {
  bytes: Uint8Array<ArrayBuffer>;
  contentType: string;
  metadata: Record<string, string>;
  modified: number;
};

type TaskState = "IN_PROGRESS" | "CANCELED" | "SUCCESS" | "ERROR";

type Request = "getProperties" | "downloadData" | "getUrl";

/** A StorageError: named by S3's error code, with the status once an answer came. */
export type FakeStorageError = Error & {
  metadata?: { httpStatusCode: number };
};

/**
 * How one upload task ends: stored; stored by the last request, the
 * PutObject or the CompleteMultipartUpload, whose answers never arrive, so the
 * task fails with ERR_NETWORK; held until it is cancelled; or failed. `after`
 * is how many parts of a multipart upload go up first; without it the hold or
 * the failure comes on the last request.
 */
export type FakeUploadAnswer =
  | "commit"
  | "lose"
  | { hold: true; after?: number }
  | { error: FakeStorageError; after?: number };

/** One request the SDK sent, once it resolved the path. */
export type FakeRequest = {
  api: string;
  path: string;
  bucket: AmplifyBucket | null;
};

type FakeAmplifyStorageOptions = {
  /** One answer per upload task, in order; "commit" once they run out. */
  answers?: FakeUploadAnswer[];
  /** The error a request rejects with. */
  errors?: Partial<Record<Request, FakeStorageError>>;
  /** The session's identity, or `null` for none. */
  identityId?: string | null;
  /** Downloads answer a Blob without arrayBuffer, as React Native 0.86's has none. */
  reactNative?: boolean;
  /** Called as `uploadData` returns its task, for a test to cancel it at that moment. */
  onUpload?: () => void;
};

const PART_SIZE = 5 * 1024 * 1024;

// DEFAULT_QUEUE_SIZE: parts are sent by four executors at once.
const EXECUTORS = 4;

// The options serializeUploadOptions leaves out of the cache key's hash.
const UNHASHED_OPTIONS = [
  "onProgress",
  "resumableUploadsCache",
  "locationCredentialsProvider",
];

const SIGNED_AT = Date.UTC(2026, 8, 29, 12);

/** A StorageError as the SDK builds it: from S3's answer with its status, or from no answer. */
export const createStorageError = (
  name: string,
  status: number | null = null,
): FakeStorageError => {
  const error = Object.assign(new Error(`The provider's own words: ${name}`), {
    name,
  });

  if (status === null) {
    return error;
  }

  return Object.assign(error, { metadata: { httpStatusCode: status } });
};

const tick = () => new Promise<void>((resolve) => queueMicrotask(resolve));

// The XHR route builds the request before it sends a byte: setRequestHeader throws a SyntaxError for a name that
// is no HTTP token and a TypeError for a value beyond Latin-1, and the SDK sends metadata as x-amz-meta-* headers.
const assertHeaders = (metadata: Record<string, string>) => {
  for (const [name, value] of Object.entries(metadata)) {
    if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) {
      throw Object.assign(new SyntaxError(`Invalid header name ${name}`), {
        name: "SyntaxError",
      });
    }

    if ([...value].some((char) => (char.codePointAt(0) ?? 0) > 0xff)) {
      throw new TypeError(`Invalid header value for ${name}`);
    }
  }
};

const hold = () => new Promise<never>(() => {});

const readData = async (data: Blob | Uint8Array) => {
  if (data instanceof Blob) {
    return new Uint8Array(await data.arrayBuffer());
  }

  return new Uint8Array(data);
};

// getUploadsCacheKey: a hash of every option but three, then the size, type
// and path, and nothing of the bytes.
const getCacheKey = (
  options: object,
  size: number,
  contentType: string,
  path: string,
) => {
  const hashed = Object.fromEntries(
    Object.entries(options).filter(
      ([name]) => !UNHASHED_OPTIONS.includes(name),
    ),
  );

  return `${JSON.stringify(hashed)}_${size}_${contentType}_custom_${path}`;
};

// Modelled on @aws-amplify/storage 6.17.0 (aws-amplify 6.22.0), read from its
// dist/esm sources:
// - client/apis/uploadData.mjs: uploadData always adds the resumable-uploads
//   cache, defaultStorage, after the caller's options;
// - providers/s3/apis/internal/uploadData/index.mjs: up to 5 MiB is one
//   PutObject (putObjectJob.mjs), more goes up in 5 MiB parts
//   (multipart/uploadHandlers.mjs, getDataChunker.mjs);
// - preventOverwrite sends `If-None-Match: *` on the PutObject and on
//   CompleteMultipartUpload, so S3 answers 412 PreconditionFailed for an
//   existing object, after every part was sent;
// - the task starts at once, but nothing is sent before the auth session
//   resolves on a later turn, and a path function is called only then with
//   the session's identity (utils/validateStorageOperationInput.mjs);
// - onProgress reports the bytes sent, summed across parts, cached ones too
//   (multipart/uploadPartExecutor.mjs, progressTracker.mjs);
// - cancel() does nothing once a task ended, and otherwise rejects `result`
//   with a CanceledError; for a multipart upload it also drops the cache
//   entry and sends AbortMultipartUpload, which cannot touch a committed
//   object (utils/transferTask.mjs);
// - a multipart upload that failed keeps its cache entry, keyed by a hash of
//   every option except onProgress, resumableUploadsCache and
//   locationCredentialsProvider, an unknown one included, then the size,
//   content type, bucket and path, never the bytes; the next uploadData with
//   the same key lists the parts S3 holds, sends only the missing ones, and
//   S3 assembles the object from both (multipart/uploadCache.mjs,
//   initialUpload.mjs);
// - service errors are StorageErrors named by S3's error code, or NotFound
//   for a HEAD, with metadata.httpStatusCode (utils/client/utils/
//   parsePayload.mjs); a request with no answer rejects with ERR_NETWORK
//   (utils/client/runtime/xhrTransferHandler.mjs);
// - getProperties is a HEAD and S3 lowercases metadata keys; downloadData
//   with bytesRange sends `Range`, which S3 refuses on an empty object with
//   416 InvalidRange; getUrl with validateObjectExistence heads the object
//   first and answers expiresAt from expiresIn (apis/internal/getUrl.mjs).
// - a multipart upload is sent by four executors that share the parts; each
//   reports the bytes of a part as they leave, before S3 acknowledges it, so
//   the summed progress reaches the size while parts are still unacknowledged
//   (multipart/uploadHandlers.mjs, uploadPartExecutor.mjs, progressTracker.mjs);
//   one executor's failed part rejects `result` while the others' parts in
//   flight finish, and CompleteMultipartUpload waits for every executor.
// The fake's executors take no new part once one failed, where the SDK's keep
// going, and it types an upload without a content type
// application/octet-stream where the SDK also guesses from the path's
// extension.
export const createFakeAmplifyStorage = ({
  answers = [],
  errors = {},
  identityId = "eu-central-1:ada",
  reactNative = false,
  onUpload = () => {},
}: FakeAmplifyStorageOptions = {}) => {
  const objects = new Map<string, StoredObject>();
  // Multipart uploads S3 holds open, by id: the bytes of each part it has.
  const open = new Map<string, Map<number, Uint8Array<ArrayBuffer>>>();
  // The SDK's resumable-uploads cache: upload ids by its cache key.
  const cache = new Map<string, string>();
  const uploads: UploadInput[] = [];
  const requests: FakeRequest[] = [];
  const calls: string[] = [];
  let invocations = 0;
  let time = Date.UTC(2026, 8, 29);

  const resolvePath = (path: AmplifyPath) => {
    if (typeof path === "string") {
      return path;
    }

    if (identityId === null) {
      throw createStorageError("NoIdentityId");
    }

    return path({ identityId });
  };

  const store = (
    path: string,
    bytes: Uint8Array<ArrayBuffer>,
    contentType: string,
    metadata: Record<string, string>,
  ) => {
    time += 1_000;
    objects.set(path, {
      bytes,
      contentType,
      metadata: { ...metadata },
      modified: time,
    });
  };

  const createTask = <TResult>(
    api: string,
    job: (isCancelled: () => boolean) => Promise<TResult>,
    handleCancel: () => void = () => {},
  ): AmplifyTaskLike<TResult> => {
    let state: TaskState = "IN_PROGRESS";

    let rejectResult: (error: Error) => void = () => {};

    const result = new Promise<TResult>((resolve, reject) => {
      rejectResult = reject;
      job(() => state === "CANCELED").then(
        (value) => {
          if (state === "IN_PROGRESS") {
            state = "SUCCESS";
            resolve(value);
          }
        },
        (error: Error) => {
          if (state === "IN_PROGRESS") {
            state = "ERROR";
            reject(error);
          }
        },
      );
    });

    return {
      result,
      cancel: () => {
        calls.push(`cancel:${api}`);

        if (state !== "IN_PROGRESS") {
          return;
        }

        state = "CANCELED";
        handleCancel();
        rejectResult(createStorageError("CanceledError"));
      },
    };
  };

  const request = async (
    api: Request,
    path: AmplifyPath,
    bucket?: AmplifyBucket,
  ) => {
    await tick();

    const resolved = resolvePath(path);
    const failure = errors[api];

    requests.push({ api, path: resolved, bucket: bucket ?? null });

    if (failure !== undefined) {
      throw failure;
    }

    return resolved;
  };

  const upload = (input: UploadInput, answer: FakeUploadAnswer) => {
    const { data, options } = input;
    const size = data instanceof Blob ? data.size : data.byteLength;
    const contentType = options.contentType ?? "application/octet-stream";
    const id = `upload-${uploads.length}`;
    let path = "";
    let cacheKey: string | null = null;
    let uploadId: string | null = null;

    // Holds or fails before the last request when the answer names no part.
    const interrupt = async () => {
      if (
        answer === "commit" ||
        answer === "lose" ||
        answer.after !== undefined
      ) {
        return;
      }

      if ("hold" in answer) {
        return hold();
      }

      throw answer.error;
    };

    const loseAnswer = () => {
      if (answer === "lose") {
        throw createStorageError("ERR_NETWORK");
      }
    };

    const refuseExisting = () => {
      if (options.preventOverwrite && objects.has(path)) {
        throw createStorageError("PreconditionFailed", 412);
      }
    };

    const sendSingle = async () => {
      calls.push(`PutObject:${path}`);
      options.onProgress({ transferredBytes: size });
      await interrupt();
      refuseExisting();
      store(path, await readData(data), contentType, options.metadata);
      loseAnswer();

      return { path, contentType, metadata: options.metadata, size };
    };

    const sendMultipart = async (isCancelled: () => boolean) => {
      const key = getCacheKey(options, size, contentType, path);
      const bytes = await readData(data);
      // uploadHandlers.mjs assigns its AbortController after an await, so a cancel before then is lost.
      const armed = true;
      const cached = cache.get(key);
      const resumed = cached !== undefined && open.has(cached);
      const current = resumed ? cached : id;

      const parts =
        open.get(current) ?? new Map<number, Uint8Array<ArrayBuffer>>();

      const whole = new Uint8Array(size);

      const queue = Array.from(
        { length: Math.ceil(size / PART_SIZE) },
        (_, index) => index + 1,
      );

      // The progress tracker sums what each executor has sent so far.
      const sentBy = Array.from({ length: EXECUTORS }, () => 0);
      let dispatched = 0;
      let failed = false;

      calls.push(`${resumed ? "ListParts" : "CreateMultipartUpload"}:${path}`);
      cacheKey = key;
      uploadId = current;
      open.set(current, parts);
      cache.set(key, current);

      const report = (executor: number, sent: number) => {
        sentBy[executor] = sent;
        options.onProgress({
          transferredBytes: sentBy.reduce((total, part) => total + part, 0),
        });
      };

      // uploadPartExecutor.mjs: a part's bytes are reported as they leave, before S3 acknowledges the part,
      // and a cached part is reported at once. A part that fails stops this executor only.
      const execute = async (executor: number) => {
        let transferred = 0;

        for (
          let part = queue.shift();
          part !== undefined;
          part = queue.shift()
        ) {
          const offset = (part - 1) * PART_SIZE;
          const length = Math.min(PART_SIZE, size - offset);

          if (failed || (armed && isCancelled())) {
            return;
          }

          if (parts.has(part)) {
            transferred += length;
            report(executor, transferred);

            continue;
          }

          if (
            typeof answer === "object" &&
            "hold" in answer &&
            answer.after !== undefined &&
            dispatched >= answer.after
          ) {
            return hold();
          }

          const fails =
            typeof answer === "object" &&
            "error" in answer &&
            answer.after === dispatched;

          dispatched += 1;
          calls.push(`UploadPart:${path}:${part}`);
          report(executor, transferred + length);
          await tick();

          if (fails && typeof answer === "object" && "error" in answer) {
            failed = true;

            throw answer.error;
          }

          parts.set(part, bytes.slice(offset, offset + length));
          transferred += length;
        }
      };

      await Promise.all(
        Array.from({ length: EXECUTORS }, (_, executor) => execute(executor)),
      );

      if (armed && isCancelled()) {
        throw createStorageError("CanceledError");
      }

      await interrupt();
      calls.push(`CompleteMultipartUpload:${path}`);
      refuseExisting();

      for (const [part, stored] of parts) {
        whole.set(stored, (part - 1) * PART_SIZE);
      }

      store(path, whole, contentType, options.metadata);
      open.delete(current);
      // S3 completed the upload, and the SDK drops its cache entry only on success.
      loseAnswer();
      cache.delete(key);

      return { path, contentType, metadata: options.metadata };
    };

    uploads.push(input);

    return createTask(
      "uploadData",
      async (isCancelled) => {
        await tick();

        path = resolvePath(input.path);
        requests.push({
          api: "uploadData",
          path,
          bucket: options.bucket ?? null,
        });
        assertHeaders(options.metadata);

        if (size <= PART_SIZE) {
          if (isCancelled()) {
            throw createStorageError("CanceledError");
          }

          return sendSingle();
        }

        return sendMultipart(isCancelled);
      },
      () => {
        if (cacheKey !== null) {
          cache.delete(cacheKey);
        }

        if (uploadId !== null && open.delete(uploadId)) {
          calls.push(`AbortMultipartUpload:${path}`);
        }
      },
    );
  };

  const sdk: AmplifyStorageLike = {
    uploadData: (input) => {
      invocations += 1;

      const task = upload(input, answers[uploads.length] ?? "commit");

      onUpload();

      return task;
    },
    getProperties: async ({ path, options }) => {
      invocations += 1;

      const resolved = await request("getProperties", path, options.bucket);
      const stored = objects.get(resolved);

      calls.push(`getProperties:${resolved}`);

      // A HEAD answer has no body, so a missing object is named NotFound.
      if (stored === undefined) {
        throw createStorageError("NotFound", 404);
      }

      return {
        size: stored.bytes.length,
        contentType: stored.contentType,
        lastModified: new Date(stored.modified),
        metadata: Object.fromEntries(
          Object.entries(stored.metadata).map(([name, value]) => [
            name.toLowerCase(),
            value,
          ]),
        ),
      };
    },
    downloadData: ({ path, options }) => {
      invocations += 1;

      return createTask("downloadData", async (isCancelled) => {
        const resolved = await request("downloadData", path, options.bucket);
        const { start, end } = options.bytesRange;
        const stored = objects.get(resolved);

        if (isCancelled()) {
          throw createStorageError("CanceledError");
        }

        calls.push(`downloadData:${resolved}:${start}-${end}`);

        if (stored === undefined) {
          throw createStorageError("NoSuchKey", 404);
        }

        if (stored.bytes.length === 0) {
          throw createStorageError("InvalidRange", 416);
        }

        const blob = new Blob([stored.bytes.slice(start, end + 1)], {
          type: stored.contentType,
        });

        if (reactNative) {
          Object.defineProperty(blob, "arrayBuffer", { value: undefined });
        }

        return { body: { blob: async () => blob } };
      });
    },
    getUrl: async ({ path, options }) => {
      invocations += 1;

      const resolved = await request("getUrl", path, options.bucket);

      calls.push(`getUrl:${resolved}:${options.expiresIn}`);

      if (options.validateObjectExistence && !objects.has(resolved)) {
        throw createStorageError("NotFound", 404);
      }

      return {
        url: new URL(
          `https://photos.s3.eu-central-1.amazonaws.com/${resolved}?X-Amz-Expires=${options.expiresIn}`,
        ),
        expiresAt: new Date(SIGNED_AT + options.expiresIn * 1_000),
      };
    },
  };

  return {
    sdk,
    calls,
    uploads,
    requests,
    signedAt: SIGNED_AT,
    /** Calls of the SDK's functions, counted as they are made. */
    invocations: () => invocations,
    seed: (
      path: string,
      bytes: Uint8Array,
      {
        contentType = "application/octet-stream",
        metadata = {},
      }: { contentType?: string; metadata?: Record<string, string> } = {},
    ) => {
      objects.set(path, {
        bytes: new Uint8Array(bytes),
        contentType,
        metadata,
        modified: time,
      });
    },
    read: (path: string) => objects.get(path)?.bytes ?? null,
    /** Multipart uploads S3 still holds open. */
    openUploads: () => open.size,
    /** Entries in the SDK's resumable-uploads cache. */
    cachedUploads: () => cache.size,
  };
};
