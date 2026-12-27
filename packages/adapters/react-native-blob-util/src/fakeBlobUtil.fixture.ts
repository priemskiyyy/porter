import type {
  BlobUtilFormPartLike,
  BlobUtilLike,
  BlobUtilStatLike,
} from "src/types/BlobUtilLike";

type Answer =
  | { status: number; headers: Record<string, string>; body: string }
  | "NETWORK"
  | "HOLD";

export type FakeRequest = {
  method: string;
  url: string;
  headers: Record<string, string>;
  body: string | BlobUtilFormPartLike[];
  /** The bytes of the file the body wraps, as the request read them. */
  bytes: Uint8Array;
  cancelled: boolean;
  /** Reports upload progress to whatever the caller registered. */
  progress: (sent: number, total: number) => void;
};

const DOCUMENTS = "/documents";
const CACHES = "/caches";
const FILE_PREFIX = "ReactNativeBlobUtil-file://";
const CONTENT_PREFIX = "ReactNativeBlobUtil-content://";

const getParent = (path: string) => path.slice(0, path.lastIndexOf("/"));

// iOS's ReqBuilder.mm hands a raw body's path to NSURL URLWithString and keeps
// its path: a `#` or `?` cuts the rest off, a percent escape is decoded, and a
// malformed escape leaves no path at all. A form part's path is used as it is.
const getReparsedPath = (path: string) => {
  const [cut = ""] = path.split(/[#?]/);

  try {
    return decodeURIComponent(cut);
  } catch {
    return null;
  }
};

// Modelled on react-native-blob-util 0.25.1, from fetch.js, fs.js,
// utils/uri.js, class/ReactNativeBlobUtilBlobResponse.js, the iOS
// ReactNativeBlobUtil.mm, ReactNativeBlobUtilFS.mm and
// ReactNativeBlobUtilReqBuilder.mm, and the Android ReactNativeBlobUtilFS.java
// and ReactNativeBlobUtilBody.java. Where the platforms differ it follows the
// stricter one: `mv` and `cp` refuse an existing destination (iOS), and
// `unlink` rejects a missing path (Android). On both, `stat` rejects a missing
// path, `mkdir` an existing one, `mv` a missing destination folder, `readFile`
// in "ascii" answers signed bytes, and a body that wraps a path holding no file
// goes out empty, which includes a raw body's path once iOS has re-parsed it as
// a URL. A request answers on a later turn, and `cancel` rejects it with the
// SDK's CanceledFetchError until it has answered.
export const createFakeBlobUtil = ({
  answer = (): Answer => ({ status: 200, headers: {}, body: "" }),
}: { answer?: (request: FakeRequest) => Answer } = {}) => {
  const files = new Map<string, { bytes: Uint8Array; modified: number }>();
  const directories = new Set<string>([DOCUMENTS, CACHES]);
  const requests: FakeRequest[] = [];
  const calls: string[] = [];
  let time = 1_000;
  let full = false;
  let fullSlice: "rejects" | "copies nothing" = "rejects";
  let early: "iOS" | "Android" | null = null;
  const locked = new Set<string>();
  let lock: "rejects" | "copies nothing" = "rejects";

  const exists = (path: string) => files.has(path) || directories.has(path);

  const getFile = (path: string) => {
    const file = files.get(path);

    if (file === undefined) {
      throw new Error(`No such file '${path}'`);
    }

    return file;
  };

  const addFolder = (path: string) => {
    for (let folder = path; folder !== ""; folder = getParent(folder)) {
      directories.add(folder);
    }
  };

  const removeTree = (path: string) => {
    files.delete(path);

    for (const key of [...files.keys()]) {
      if (key.startsWith(`${path}/`)) {
        files.delete(key);
      }
    }

    for (const folder of [...directories]) {
      if (folder === path || folder.startsWith(`${path}/`)) {
        directories.delete(folder);
      }
    }
  };

  const refuseDestination = (destination: string) => {
    if (exists(destination)) {
      throw new Error(`'${destination}' already exists`);
    }

    if (!directories.has(getParent(destination))) {
      throw new Error(`No folder for '${destination}'`);
    }
  };

  const getSentBytes = (body: string | BlobUtilFormPartLike[]) => {
    if (typeof body === "string") {
      const path = getReparsedPath(body.slice(FILE_PREFIX.length));

      if (path === null || locked.has(path)) {
        return new Uint8Array(0);
      }

      return new Uint8Array(files.get(path)?.bytes ?? []);
    }

    const data = body.find((part) => part.filename !== undefined)?.data ?? "";

    const path = data.startsWith(CONTENT_PREFIX)
      ? data.slice(CONTENT_PREFIX.length)
      : data.slice(FILE_PREFIX.length);

    return new Uint8Array(
      (locked.has(path) ? undefined : files.get(path)?.bytes) ?? [],
    );
  };

  const fs: BlobUtilLike["fs"] = {
    dirs: {
      get DocumentDir() {
        calls.push("dirs:DocumentDir");

        return DOCUMENTS;
      },
      get CacheDir() {
        calls.push("dirs:CacheDir");

        return CACHES;
      },
    },
    exists: async (path) => {
      calls.push(`exists:${path}`);

      return exists(path);
    },
    isDir: async (path) => {
      calls.push(`isDir:${path}`);

      return directories.has(path);
    },
    stat: async (path): Promise<BlobUtilStatLike> => {
      calls.push(`stat:${path}`);

      const file = files.get(path);

      if (file !== undefined) {
        return {
          size: file.bytes.length,
          lastModified: file.modified,
          type: "file",
        };
      }

      if (directories.has(path)) {
        return { size: 0, lastModified: time, type: "directory" };
      }

      throw new Error(`failed to stat path \`${path}\``);
    },
    readFile: async (path) => {
      calls.push(`readFile:${path}`);

      return Array.from(new Int8Array(getFile(path).bytes));
    },
    writeFile: async (path, data) => {
      calls.push(`writeFile:${path}`);

      if (directories.has(path)) {
        throw new Error(`Expecting a file but '${path}' is a directory`);
      }

      if (full) {
        throw new Error("write failed: ENOSPC (No space left on device)");
      }

      addFolder(getParent(path));
      time += 1;
      files.set(path, { bytes: Uint8Array.from(data), modified: time });
    },
    cp: async (path, destination) => {
      calls.push(`cp:${path}`);

      // iOS answers success for an asset it cannot resolve, and writes no file.
      if (!files.has(path) && path.startsWith("assets-library://")) {
        return true;
      }

      const file = getFile(path);

      if (full) {
        throw new Error("write failed: ENOSPC (No space left on device)");
      }

      refuseDestination(destination);
      time += 1;
      files.set(destination, {
        bytes: new Uint8Array(file.bytes),
        modified: time,
      });

      return true;
    },
    mv: async (path, destination) => {
      calls.push(`mv:${path}`);

      const file = getFile(path);

      refuseDestination(destination);
      files.delete(path);
      files.set(destination, file);

      return true;
    },
    mkdir: async (path) => {
      calls.push(`mkdir:${path}`);

      if (exists(path)) {
        throw new Error(`'${path}' already exists`);
      }

      addFolder(path);
    },
    unlink: async (path) => {
      calls.push(`unlink:${path}`);

      if (!exists(path)) {
        throw new Error(`Failed to delete '${path}'`);
      }

      removeTree(path);
    },
    slice: async (path, destination, start, end) => {
      calls.push(`slice:${path}`);

      // fs.js asks for the source's size when the start is 0, and Android answers it only for a path.
      if (start === 0 && !path.startsWith("/")) {
        throw new Error(`failed to stat path \`${path}\``);
      }

      const file = getFile(path);

      if (locked.has(path) && lock === "rejects") {
        throw new Error("open failed: EACCES (Permission denied)");
      }

      if (full && fullSlice === "rejects") {
        throw new Error("write failed: ENOSPC (No space left on device)");
      }

      files.set(destination, {
        bytes:
          locked.has(path) || full
            ? new Uint8Array()
            : file.bytes.slice(start, end),
        modified: time,
      });

      return destination;
    },
  };

  const wrap = (path: string) => {
    if (path.startsWith("content://")) {
      return `${CONTENT_PREFIX}${path}`;
    }

    return `${FILE_PREFIX}${path}`;
  };

  const fetch: BlobUtilLike["fetch"] = (method, url, headers, body) => {
    calls.push(`fetch:${method} ${url}`);

    let settled = false;

    let reportProgress: (sent: number, total: number) => void = () => {};

    let rejectTask: (error: Error) => void = () => {};

    const request: FakeRequest = {
      method,
      url,
      headers,
      body,
      bytes: getSentBytes(body),
      cancelled: false,
      progress: (sent, total) => {
        reportProgress(sent, total);
      },
    };

    requests.push(request);

    const promise = new Promise<{
      info: () => { status: number; headers: Record<string, string> };
      text: () => string;
    }>((resolve, reject) => {
      rejectTask = reject;
      queueMicrotask(() => {
        const answered = answer(request);

        if (answered === "HOLD" || settled) {
          return;
        }

        settled = true;

        if (answered === "NETWORK") {
          reject(new Error("The network connection was lost."));

          return;
        }

        resolve({
          // @ts-expect-error the SDK's own fallback info carries no headers
          info: () => {
            if (early === "iOS") {
              return { status: answered.status };
            }

            if (early === "Android") {
              return {};
            }

            return { status: answered.status, headers: answered.headers };
          },
          text: () => answered.body,
        });
      });
    });

    return Object.assign(promise, {
      uploadProgress: (callback: (sent: number, total: number) => void) => {
        reportProgress = callback;
      },
      cancel: () => {
        if (settled) {
          return;
        }

        settled = true;
        request.cancelled = true;
        rejectTask(
          Object.assign(new Error("canceled"), {
            name: "ReactNativeBlobUtilCanceledFetch",
          }),
        );
      },
    });
  };

  const sdk: BlobUtilLike = { fetch, wrap, fs };

  return {
    sdk,
    requests,
    calls,
    seed: (path: string, bytes: Uint8Array) => {
      addFolder(getParent(path));
      files.set(path, { bytes: new Uint8Array(bytes), modified: 0 });
    },
    folder: (path: string) => {
      addFolder(path);
    },
    read: (path: string) => files.get(path)?.bytes ?? null,
    paths: () => [...files.keys()],
    /**
     * Seeds a file that exists and cannot be opened. Its body goes out empty:
     * ReactNativeBlobUtilBody.java swallows the exception, and
     * ReactNativeBlobUtilReqBuilder.mm sets no body. A slice of it rejects on
     * Android, and on iOS copies nothing and resolves.
     */
    seedLocked: (path: string, bytes: Uint8Array, slice: typeof lock) => {
      addFolder(getParent(path));
      files.set(path, { bytes: new Uint8Array(bytes), modified: 0 });
      locked.add(path);
      lock = slice;
    },
    /** Makes every later answer come before the SDK's state event, whose place an info takes that holds only the status on iOS, and nothing on Android: fetch.js and ReactNativeBlobUtilRequest.mm. */
    answerEarly: (platform: "iOS" | "Android") => {
      early = platform;
    },
    /** Makes every later `writeFile` and `cp` reject before it creates anything, as a full disk does. A slice rejects on Android, and on iOS its stream may write nothing and say nothing. */
    fill: (slice: typeof fullSlice = "rejects") => {
      full = true;
      fullSlice = slice;
    },
  };
};
