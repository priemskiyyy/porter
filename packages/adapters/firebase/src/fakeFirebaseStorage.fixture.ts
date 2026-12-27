import type { FirebaseMetadataLike } from "src/types/FirebaseMetadataLike";
import type { FirebaseStorageFunctionsLike } from "src/types/FirebaseStorageFunctionsLike";
import type { FirebaseStorageLike } from "src/types/FirebaseStorageLike";
import type { FirebaseUploadTaskLike } from "src/types/FirebaseUploadTaskLike";

type UploadMetadata = Parameters<
  FirebaseStorageFunctionsLike["uploadBytesResumable"]
>[2];

type StorageError = Error & { code: string };

type Observer = {
  next: Parameters<FirebaseUploadTaskLike["on"]>[1];
  error: (error: StorageError) => void;
  complete: () => void;
};

type TaskState = "running" | "success" | "canceled" | "error";

type Request = "getMetadata" | "getBytes" | "deleteObject" | "getDownloadURL";

/**
 * How one upload task ends: stored; still running until cancelled; stored
 * while every answer is lost, until the SDK gives up retrying with
 * storage/retry-limit-exceeded; failed with a StorageError code before
 * anything is stored; or, with `stored`, failed with one after the last chunk
 * was stored, as when the follow-up metadata request is refused.
 */
export type FakeUploadAnswer =
  "commit" | "hold" | "lose" | { code: string; stored?: boolean };

export type FakeUpload = {
  path: string;
  data: Blob | Uint8Array;
  metadata: UploadMetadata;
};

type FakeFirebaseStorageOptions = {
  /** One answer per upload task, in order; "commit" once they run out. */
  answers?: FakeUploadAnswer[];
  /** A StorageError code a request rejects with. */
  errors?: Partial<Record<Request, string>>;
};

const RESUMABLE_THRESHOLD = 256 * 1024;

const FIRST_CHUNK = 256 * 1024;

const LARGEST_CHUNK = 32 * 1024 * 1024;

const createStorageError = (code: string, status = 0): StorageError =>
  Object.assign(new Error(`Firebase Storage: fake failure (${code})`), {
    code,
    name: "FirebaseError",
    status,
  });

// The byte offsets a resumable upload reports: chunks of 256 KiB, doubled
// after each one while the doubled size stays under 32 MiB.
const getChunkEnds = (total: number) => {
  const ends: number[] = [];
  let offset = 0;
  let chunk = FIRST_CHUNK;

  while (offset < total) {
    offset = Math.min(total, offset + chunk);
    ends.push(offset);

    if (chunk * 2 < LARGEST_CHUNK) {
      chunk *= 2;
    }
  }

  return ends;
};

// The SDK's FbsBlob keeps data only for a Blob of this realm or a Uint8Array; any other object uploads as the string "undefined" with size 0.
const readData = async (data: Blob | Uint8Array) => {
  if (data instanceof Blob) {
    return new Uint8Array(await data.arrayBuffer());
  }

  if (data instanceof Uint8Array) {
    return new Uint8Array(data);
  }

  return new TextEncoder().encode("undefined");
};

const getSize = (data: Blob | Uint8Array) => {
  if (data instanceof Blob) {
    return data.size;
  }

  if (data instanceof Uint8Array) {
    return data.byteLength;
  }

  return 0;
};

const tick = () => new Promise<void>((resolve) => queueMicrotask(resolve));

// Modelled on firebase 12.19.0 (@firebase/storage 0.14.5):
// - uploadBytesResumable starts its task at once, but sends nothing before
//   the auth and App Check tokens resolve on a later microtask;
// - `on` adds an observer and replays the task's current state to it, and
//   every observer call is queued as a microtask, bound when it is queued, so
//   one queued before an unsubscribe still arrives;
// - up to 256 KiB go as one multipart request that reports progress only
//   once stored; larger uploads go resumable, reporting each chunk's end;
// - cancel() takes effect only on a running task and ends it with a
//   "storage/canceled" StorageError to the error observers;
// - errors are StorageErrors: FirebaseErrors named "FirebaseError" whose
//   code is "storage/<code>" and whose message names the object;
// - a missing object rejects getMetadata, getBytes, deleteObject and
//   getDownloadURL with "storage/object-not-found";
// - getBytes(ref, maximum) sends `Range: bytes=0-<maximum>` and slices the
//   answer to `maximum` bytes: a larger object is truncated, never refused,
//   and an empty object is answered 416, which the SDK raises as a
//   "storage/unknown" StorageError with status 416;
// - the stored content type is the metadata's, else the Blob's type, else
//   application/octet-stream.
export const createFakeFirebaseStorage = ({
  answers = [],
  errors = {},
}: FakeFirebaseStorageOptions = {}) => {
  const files = new Map<
    string,
    { bytes: Uint8Array; metadata: FirebaseMetadataLike }
  >();

  const tasks: Set<Observer>[] = [];
  const uploads: FakeUpload[] = [];
  const calls: string[] = [];
  let time = Date.UTC(2026, 8, 29);

  const storage: FirebaseStorageLike = { maxUploadRetryTime: 600_000 };

  const store = (
    path: string,
    bytes: Uint8Array,
    metadata: Omit<FirebaseMetadataLike, "size" | "updated">,
  ) => {
    time += 1_000;

    const stored = {
      ...metadata,
      size: bytes.length,
      updated: new Date(time).toISOString(),
    };

    files.set(path, { bytes, metadata: stored });

    return stored;
  };

  const request = async (name: Request, path: string) => {
    await tick();

    const code = errors[name];

    if (code !== undefined) {
      throw createStorageError(code);
    }

    const file = files.get(path);

    if (file === undefined) {
      throw createStorageError("storage/object-not-found");
    }

    return file;
  };

  const createTask = (
    path: string,
    data: Blob | Uint8Array,
    metadata: UploadMetadata,
    answer: FakeUploadAnswer,
  ): FirebaseUploadTaskLike => {
    const observers = new Set<Observer>();
    const totalBytes = getSize(data);
    let state: TaskState = "running";
    let transferred = 0;
    let failure = createStorageError("storage/unknown");
    let stored: FirebaseMetadataLike = { ...metadata, size: 0, updated: "" };

    tasks.push(observers);

    const notify = (observer: Observer) => {
      const snapshot = { bytesTransferred: transferred, totalBytes };
      const error = failure;

      if (state === "running") {
        queueMicrotask(() => observer.next(snapshot));

        return;
      }

      if (state === "success") {
        queueMicrotask(() => observer.complete());

        return;
      }

      queueMicrotask(() => observer.error(error));
    };

    const transition = (next: TaskState) => {
      state = next;
      observers.forEach(notify);
    };

    const report = (bytes: number) => {
      if (bytes === transferred) {
        return;
      }

      transferred = bytes;
      observers.forEach(notify);
    };

    const send = async () => {
      await tick();

      if (state !== "running") {
        return;
      }

      if (typeof answer === "object" && answer.stored !== true) {
        failure = createStorageError(answer.code);
        transition("error");

        return;
      }

      const ends =
        totalBytes > RESUMABLE_THRESHOLD ? getChunkEnds(totalBytes) : [];

      for (const end of ends.slice(0, -1)) {
        await tick();

        if (state !== "running") {
          return;
        }

        report(end);
      }

      if (answer === "hold") {
        return;
      }

      const bytes = await readData(data);

      if (state !== "running") {
        return;
      }

      const type = data instanceof Blob ? data.type : "";

      const kept = store(path, bytes, {
        contentType: metadata.contentType || type || "application/octet-stream",
        customMetadata: metadata.customMetadata,
      });

      if (answer === "lose") {
        failure = createStorageError("storage/retry-limit-exceeded");
        transition("error");

        return;
      }

      if (typeof answer === "object") {
        // The SDK counts the bytes of a file that goes in one request only when it succeeds.
        if (totalBytes > RESUMABLE_THRESHOLD) {
          report(totalBytes);
        }

        failure = createStorageError(answer.code);
        transition("error");

        return;
      }

      stored = kept;
      report(totalBytes);
      transition("success");
    };

    const task: FirebaseUploadTaskLike = {
      get snapshot() {
        return { metadata: stored, bytesTransferred: transferred };
      },
      on: (_event, next, error, complete) => {
        const observer = { next, error, complete };

        observers.add(observer);
        notify(observer);

        return () => {
          observers.delete(observer);
        };
      },
      cancel: () => {
        calls.push(`cancel:${path}`);

        if (state !== "running") {
          return false;
        }

        failure = createStorageError("storage/canceled");
        transition("canceled");

        return true;
      },
    };

    send();

    return task;
  };

  const sdk: FirebaseStorageFunctionsLike = {
    ref: (_storage, path) => {
      calls.push(`ref:${path}`);

      return { fullPath: path };
    },
    uploadBytesResumable: ({ fullPath }, data, metadata) => {
      calls.push(`uploadBytesResumable:${fullPath}`);
      uploads.push({ path: fullPath, data, metadata });

      return createTask(
        fullPath,
        data,
        metadata,
        answers[uploads.length - 1] ?? "commit",
      );
    },
    getMetadata: async ({ fullPath }) => {
      calls.push(`getMetadata:${fullPath}`);

      const { metadata } = await request("getMetadata", fullPath);

      return { ...metadata };
    },
    getBytes: async ({ fullPath }, maxDownloadSizeBytes) => {
      calls.push(`getBytes:${fullPath}:${maxDownloadSizeBytes}`);

      const { bytes } = await request("getBytes", fullPath);

      if (bytes.length === 0) {
        throw createStorageError("storage/unknown", 416);
      }

      return bytes.slice(0, maxDownloadSizeBytes).buffer;
    },
    deleteObject: async ({ fullPath }) => {
      calls.push(`deleteObject:${fullPath}`);
      await request("deleteObject", fullPath);
      files.delete(fullPath);
    },
    getDownloadURL: async ({ fullPath }) => {
      calls.push(`getDownloadURL:${fullPath}`);
      await request("getDownloadURL", fullPath);

      return `https://firebasestorage.googleapis.com/v0/b/porter.appspot.com/o/${encodeURIComponent(fullPath)}?alt=media&token=fake`;
    },
  };

  return {
    sdk,
    storage,
    calls,
    uploads,
    /** Observers still subscribed, across every task. */
    observers: () => tasks.reduce((count, task) => count + task.size, 0),
    seed: (
      path: string,
      bytes: Uint8Array,
      metadata: Omit<FirebaseMetadataLike, "size" | "updated"> = {},
    ) => store(path, new Uint8Array(bytes), metadata),
    read: (path: string) => files.get(path)?.bytes ?? null,
  };
};
