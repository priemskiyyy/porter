import type { FirebaseMetadataLike } from "src/types/FirebaseMetadataLike";
import type { FirebaseStorageModuleLike } from "src/types/FirebaseStorageModuleLike";
import type { FirebaseTaskLike } from "src/types/FirebaseTaskLike";
import type { FirebaseTaskSnapshotLike } from "src/types/FirebaseTaskSnapshotLike";

type FakeStorage = { bucket: string };

type UploadMetadata = Parameters<
  FirebaseStorageModuleLike<FakeStorage>["putFile"]
>[2];

export type FakeUpload = {
  fullPath: string;
  filePath: string | null;
  metadata: UploadMetadata;
};

type FakeOptions = {
  /** Holds every upload after its first progress event until it is cancelled. */
  pause?: boolean;
  /** Reports a total of -1 until the upload ends. */
  unknownSize?: boolean;
  /** Registers each native task only when `register()` is called, then emits nothing until it is cancelled, as while the device is offline. */
  offline?: boolean;
};

// What the SDK's snapshot holds before the server answered.
const EMPTY: FirebaseMetadataLike = { size: 0, updated: "" };

// NativeFirebaseError: the namespace joins the native code, and the message
// carries the SDK's own text.
class FakeNativeFirebaseError extends Error {
  code: string;

  constructor(code: string) {
    super(`[storage/${code}] The native module rejected the call.`);
    this.code = `storage/${code}`;
  }
}

// The app package's toFilePath: the first file:// goes, an escaped path is decoded, whatever the scheme.
const toFilePath = (uri: string) => {
  const path = uri.replace("file://", "");

  if (path.includes("%")) {
    return decodeURIComponent(path);
  }

  return path;
};

// The storage package's ref(): a key that decodes to something starting with a scheme is read as a URL, and
// decoding a stray % throws. An http URL names its own bucket and path; only the path is kept here.
const getReferencePath = (key: string) => {
  if (!/^[A-Za-z]+:\/\//.test(decodeURIComponent(key))) {
    return key;
  }

  const parts = decodeURIComponent(key).match(
    /\/b\/(.*)\/o\/([a-zA-Z0-9./\-_]+)(.*)/,
  );

  if (!key.startsWith("http") || parts === null) {
    throw new Error(
      "firebase.storage().refFromURL(*) 'url' must be a string value and begin with 'gs://' or 'https://'.",
    );
  }

  return parts[2] ?? "";
};

// Modelled on @react-native-firebase/storage 26.4.0, on Android where the
// platforms differ:
// - a Task starts on its first `on` or `then` and emits on a later turn
//   (StorageTask.ts), and its promise rejects unhandled without a handler;
// - putFile strips file:// and decodes the path whatever the scheme, and
//   native finds a file by the string it then receives, so a content:// URI
//   is found only when that string is the URI itself; a missing local file
//   emits an error snapshot, then rejects with storage/file-not-found;
// - ref() reads a key that decodes to a URL as one, and throws on a stray %;
// - every rejection is a NativeFirebaseError coded "storage/<native code>";
// - cancel() before the native task registered is dropped (setTaskStatus
//   answers false, otherwise true); a cancelled task emits, then rejects
//   storage/cancelled;
// - getMetadata, getDownloadURL and deleteObject reject a missing object
//   with storage/object-not-found;
// - metadata keeps `updated` as yyyy-MM-ddTHH:mm:ssZ and leaves out an empty
//   content type or custom metadata; on iOS it leaves out a zero size too.
// The SDK's own deferred unsubscribe after a failure is left out, so the
// observer count proves the adapter's.
export const createFakeFirebaseStorageModule = ({
  pause = false,
  unknownSize = false,
  offline = false,
}: FakeOptions = {}) => {
  const storage: FakeStorage = { bucket: "porter-fake.appspot.com" };
  const files = new Map<string, Uint8Array>();

  const objects = new Map<
    string,
    { bytes: Uint8Array; metadata: FirebaseMetadataLike }
  >();

  const uploads: FakeUpload[] = [];
  const calls: string[] = [];
  let observers = 0;
  let failure: string | null = null;
  let lost = false;
  let time = Date.parse("2026-09-29T12:00:00Z");

  let reachPause = () => {};

  let register = () => {};

  const paused = new Promise<void>((resolve) => {
    reachPause = resolve;
  });

  const takeFailure = () => {
    const code = failure;

    failure = null;

    return code;
  };

  const store = (
    fullPath: string,
    bytes: Uint8Array,
    { contentType, customMetadata = {} }: UploadMetadata,
  ) => {
    time += 1_000;

    const metadata: FirebaseMetadataLike = {
      contentType: contentType ?? "application/octet-stream",
      updated: new Date(time).toISOString().replace(/\.\d{3}Z$/, "Z"),
    };

    if (bytes.length > 0) {
      metadata.size = bytes.length;
    }

    if (Object.keys(customMetadata).length > 0) {
      metadata.customMetadata = { ...customMetadata };
    }

    objects.set(fullPath, { bytes: new Uint8Array(bytes), metadata });

    return metadata;
  };

  const findObject = (fullPath: string) => {
    const refused = takeFailure();

    if (refused !== null) {
      throw new FakeNativeFirebaseError(refused);
    }

    const found = objects.get(fullPath);

    if (found === undefined) {
      throw new FakeNativeFirebaseError("object-not-found");
    }

    return found;
  };

  const createTask = (
    fullPath: string,
    read: () => Uint8Array | null,
    metadata: UploadMetadata,
  ): FirebaseTaskLike => {
    const listeners = new Set<(snapshot: FirebaseTaskSnapshotLike) => void>();
    let started: Promise<FirebaseTaskSnapshotLike> | null = null;
    let registered = false;
    let cancelled = false;

    let wake = () => {};

    const emit = (
      bytesTransferred: number,
      totalBytes: number,
      snapshotMetadata = EMPTY,
    ) => {
      for (const listener of [...listeners]) {
        listener({ bytesTransferred, totalBytes, metadata: snapshotMetadata });
      }
    };

    const begin = async () => {
      // The native module answers on a later turn.
      await Promise.resolve();

      const bytes = read();

      if (bytes === null) {
        emit(0, 0);

        throw new FakeNativeFirebaseError("file-not-found");
      }

      const refused = takeFailure();

      if (refused !== null) {
        emit(0, bytes.length);

        throw new FakeNativeFirebaseError(refused);
      }

      const half = Math.ceil(bytes.length / 2);

      if (offline) {
        await new Promise<void>((resolve) => {
          register = resolve;
        });

        registered = true;

        await new Promise<void>((resolve) => {
          wake = resolve;
        });

        throw new FakeNativeFirebaseError("cancelled");
      }

      registered = true;
      emit(half, unknownSize ? -1 : bytes.length);

      if (pause) {
        await new Promise<void>((resolve) => {
          wake = resolve;
          reachPause();
        });
      }

      if (cancelled) {
        emit(half, bytes.length);

        throw new FakeNativeFirebaseError("cancelled");
      }

      const stored = store(fullPath, bytes, metadata);

      if (lost) {
        lost = false;
        emit(bytes.length, bytes.length);

        throw new FakeNativeFirebaseError("retry-limit-exceeded");
      }

      emit(bytes.length, bytes.length, stored);

      return {
        bytesTransferred: bytes.length,
        totalBytes: bytes.length,
        metadata: stored,
      };
    };

    const start = () => {
      if (started === null) {
        started = begin();
      }

      return started;
    };

    return {
      on: (event, next) => {
        calls.push(`on:${event}`);
        start();
        listeners.add(next);
        observers += 1;

        return () => {
          calls.push("unsubscribe");

          if (listeners.delete(next)) {
            observers -= 1;
          }
        };
      },
      then: (onFulfilled, onRejected) => {
        calls.push("then");
        start().then(onFulfilled, onRejected);
      },
      cancel: () => {
        calls.push("cancel");

        if (!registered) {
          return false;
        }

        cancelled = true;
        wake();

        return true;
      },
    };
  };

  const sdk: FirebaseStorageModuleLike<FakeStorage> = {
    ref: (target, path) => {
      calls.push(`ref:${target.bucket}/${path}`);

      return { fullPath: getReferencePath(path) };
    },
    putFile: (reference, filePath, metadata) => {
      calls.push(`putFile:${filePath}`);
      uploads.push({ fullPath: reference.fullPath, filePath, metadata });

      return createTask(
        reference.fullPath,
        () => files.get(toFilePath(filePath)) ?? null,
        metadata,
      );
    },
    uploadBytesResumable: (reference, data, metadata) => {
      // The SDK base64-encodes a copy before anything starts.
      const copy = new Uint8Array(data);

      calls.push("uploadBytesResumable");
      uploads.push({ fullPath: reference.fullPath, filePath: null, metadata });

      return createTask(reference.fullPath, () => copy, metadata);
    },
    getMetadata: async ({ fullPath }) => {
      calls.push(`getMetadata:${fullPath}`);

      return { ...findObject(fullPath).metadata };
    },
    getDownloadURL: async ({ fullPath }) => {
      calls.push(`getDownloadURL:${fullPath}`);
      findObject(fullPath);

      return `https://firebasestorage.googleapis.com/v0/b/${storage.bucket}/o/${encodeURIComponent(fullPath)}?alt=media&token=fake`;
    },
    deleteObject: async ({ fullPath }) => {
      calls.push(`deleteObject:${fullPath}`);
      findObject(fullPath);
      objects.delete(fullPath);
    },
  };

  return {
    sdk,
    storage,
    calls,
    uploads,
    /** Resolves once an upload reached its pause. */
    paused,
    observers: () => observers,
    /** Resolves the native task once `register()` is called, in an offline fake. */
    register: () => {
      register();
    },
    /** Puts a file on the fake device: a content:// URI is found by the URI itself, a file:// URI by its decoded path. */
    seedFile: (uri: string, bytes: Uint8Array) => {
      if (uri.startsWith("content://")) {
        files.set(uri, new Uint8Array(bytes));

        return;
      }

      files.set(toFilePath(uri), new Uint8Array(bytes));
    },
    seedObject: (
      fullPath: string,
      bytes: Uint8Array,
      metadata: FirebaseMetadataLike,
    ) => {
      objects.set(fullPath, { bytes: new Uint8Array(bytes), metadata });
    },
    object: (fullPath: string) => objects.get(fullPath) ?? null,
    /** Rejects the next SDK call with this native code. */
    fail: (code: string) => {
      failure = code;
    },
    /** Keeps the next upload, then rejects it with storage/retry-limit-exceeded, as the native SDK does once its retries of a lost answer ran out. */
    loseAnswer: () => {
      lost = true;
    },
  };
};
