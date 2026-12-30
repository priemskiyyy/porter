import type {
  ExpoDirectoryLike,
  ExpoFileLike,
  ExpoFileSystemLike,
  ExpoUploadOptionsLike,
} from "src/types/ExpoFileSystemLike";

type Path = string | { uri: string };

type UploadAnswerLike = {
  status: number;
  headers: Record<string, string>;
  body: string;
};

type UploadAnswer = UploadAnswerLike | "NETWORK" | "HOLD";

export type FakeUpload = {
  url: string;
  options: ExpoUploadOptionsLike;
  bytes: Uint8Array;
  /** The file the task uploads; a multipart part is named after its last path component. */
  uri: string;
};

// What a multipart body adds around its file, which the native samples count.
const FORM_FRAMING = 200;

const SCHEMES = ["file:", "content:"];

const TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  txt: "text/plain",
};

const getUri = (path: Path) => {
  if (typeof path === "string") {
    return path;
  }

  return path.uri;
};

// Joins parts as the SDK does, keeping the scheme's slashes.
const join = (paths: Path[]) =>
  paths.map(getUri).reduce((uri, part) => {
    if (uri === "") {
      return part.replace(/\/+$/, "");
    }

    return `${uri.replace(/\/+$/, "")}/${part.replace(/^\/+|\/+$/g, "")}`;
  }, "");

// Modelled on expo-file-system 57.0.7 on iOS, and with `expo: 58` on 58.0.18,
// where `write` and `readBytes` are promises: `move` with `overwrite` removes
// whatever is at the destination, a folder included, before moving, an upload
// task in a background session, the default, sends its request once more when
// the connection closes unanswered, as it did on iOS 26.5, a File made from a
// URI that is neither file nor content throws, and a multipart upload's native
// progress counts the framing before the SDK's last sample of the file's size.
export const createFakeExpoFileSystem = ({
  upload = (): UploadAnswer => ({ status: 200, headers: {}, body: "" }),
  expo = 57,
} = {}) => {
  // The native code of 58 runs these later, and what it throws is a rejection.
  const run = <TValue>(work: () => TValue): TValue | Promise<TValue> => {
    if (expo === 57) {
      return work();
    }

    return new Promise((resolve) => setTimeout(resolve, 0)).then(work);
  };

  const files = new Map<string, { bytes: Uint8Array; modified: number }>();
  const directories = new Set<string>(["file:///document", "file:///cache"]);
  const uploads: FakeUpload[] = [];
  const calls: string[] = [];
  let time = 1_000;
  let full = false;
  let room = Number.POSITIVE_INFINITY;
  let folderless = false;
  const pipes = new Set<string>();

  const isDirectory = (uri: string) =>
    directories.has(uri) ||
    [...files.keys()].some((key) => key.startsWith(`${uri}/`));

  const removeTree = (uri: string) => {
    files.delete(uri);

    for (const key of [...files.keys()]) {
      if (key.startsWith(`${uri}/`)) {
        files.delete(key);
      }
    }

    directories.delete(uri);
  };

  class FakeDirectory implements ExpoDirectoryLike {
    uri: string;

    constructor(...paths: string[]) {
      this.uri = join(paths);
    }

    get exists() {
      return isDirectory(this.uri);
    }

    create() {
      calls.push(`mkdir:${this.uri}`);

      if (folderless) {
        throw new Error("The folder could not be created.");
      }

      directories.add(this.uri);
    }

    delete() {
      calls.push(`delete:${this.uri}`);
      removeTree(this.uri);
    }
  }

  class FakeFile implements ExpoFileLike {
    uri: string;

    constructor(...paths: string[]) {
      this.uri = join(paths);

      if (!SCHEMES.some((scheme) => this.uri.startsWith(scheme))) {
        throw new Error(`${this.uri} is not a file URI.`);
      }
    }

    get exists() {
      return files.has(this.uri);
    }

    get size() {
      return files.get(this.uri)?.bytes.length ?? 0;
    }

    get type() {
      return TYPES[this.uri.split(".").pop() ?? ""] ?? "";
    }

    get modificationTime() {
      return files.get(this.uri)?.modified ?? null;
    }

    async bytes() {
      calls.push(`read:${this.uri}`);

      const file = files.get(this.uri);

      if (file === undefined) {
        throw new Error(`No file at ${this.uri}`);
      }

      return new Uint8Array(file.bytes);
    }

    write(content: Uint8Array) {
      calls.push(`write:${this.uri}`);

      return run(() => {
        if (full) {
          throw new Error("There is not enough space on the disk.");
        }

        time += 1;
        files.set(this.uri, {
          bytes: content.slice(0, room),
          modified: time,
        });
      });
    }

    delete() {
      calls.push(`delete:${this.uri}`);
      files.delete(this.uri);
    }

    async copy(destination: Path) {
      const target = join([destination]);
      const file = files.get(this.uri);

      calls.push(`copy:${this.uri}`);

      if (file === undefined) {
        throw new Error(`No file at ${this.uri}`);
      }

      if (full) {
        throw new Error("There is not enough space on the disk.");
      }

      files.set(target, {
        bytes: pipes.has(this.uri)
          ? new Uint8Array()
          : new Uint8Array(file.bytes),
        modified: file.modified,
      });
    }

    async move(destination: Path, options: { overwrite?: boolean } = {}) {
      const target = join([destination]);
      const file = files.get(this.uri);

      calls.push(`move:${this.uri}`);

      if (file === undefined) {
        throw new Error(`No file at ${this.uri}`);
      }

      if (options.overwrite === true) {
        removeTree(target);
      }

      files.delete(this.uri);
      time += 1;
      files.set(target, { bytes: file.bytes, modified: time });
      this.uri = target;
    }

    open() {
      const file = files.get(this.uri);
      let isClosed = false;

      const handle: {
        offset: number | null;
        readBytes: (length: number) => Uint8Array | Promise<Uint8Array>;
        close: () => void;
      } = {
        offset: 0,
        readBytes: (length: number) =>
          run(() => {
            if (isClosed) {
              throw new Error("The file handle is closed.");
            }

            const start = handle.offset ?? 0;

            handle.offset = start + length;

            return new Uint8Array(
              file?.bytes.subarray(start, start + length) ?? [],
            );
          }),
        close: () => {
          isClosed = true;
        },
      };

      return handle;
    }

    createUploadTask(url: string, options: ExpoUploadOptionsLike = {}) {
      const bytes = new Uint8Array(files.get(this.uri)?.bytes ?? []);
      const uri = this.uri;

      calls.push(`upload:${url}`);

      const send = async (resends: number): Promise<UploadAnswerLike> => {
        uploads.push({ url, options, bytes, uri });

        if (options.uploadType === sdk.UploadType.MULTIPART) {
          options.onProgress?.({
            bytesSent: FORM_FRAMING + bytes.length / 2,
            totalBytes: FORM_FRAMING + bytes.length,
          });
          options.onProgress?.({
            bytesSent: FORM_FRAMING + bytes.length,
            totalBytes: FORM_FRAMING + bytes.length,
          });
        }

        // The SDK's synthetic final report of the file's size.
        options.onProgress?.({
          bytesSent: bytes.length,
          totalBytes: bytes.length,
        });
        await Promise.resolve();

        // The SDK rejects with an AbortError once its signal aborts.
        if (options.signal?.aborted === true) {
          throw new Error("AbortError");
        }

        const answer = upload();

        if (answer === "HOLD") {
          await new Promise((resolve) => {
            options.signal?.addEventListener("abort", resolve);
          });

          throw new Error("AbortError");
        }

        if (answer === "NETWORK" && resends > 0) {
          return send(resends - 1);
        }

        if (answer === "NETWORK") {
          throw new Error("The network connection was lost.");
        }

        return answer;
      };

      return {
        uploadAsync: () => send(options.sessionType === "foreground" ? 0 : 1),
        cancel: () => {},
      };
    }
  }

  const sdk: ExpoFileSystemLike = {
    File: FakeFile,
    Directory: FakeDirectory,
    Paths: {
      document: new FakeDirectory("file:///document"),
      cache: new FakeDirectory("file:///cache"),
    },
    FileMode: { ReadOnly: "r" },
    UploadType: { BINARY_CONTENT: 0, MULTIPART: 1 },
  };

  return {
    sdk,
    uploads,
    calls,
    seed: (uri: string, bytes: Uint8Array) => {
      files.set(uri, { bytes: new Uint8Array(bytes), modified: 0 });
    },
    read: (uri: string) => files.get(uri)?.bytes ?? null,
    uris: () => [...files.keys()],
    folders: () => [...directories],
    /** Seeds a file whose copy comes out empty, as Android's does for a content URI that its provider serves as a pipe: Utilities.kt copies the size of the channel, which is 0. */
    seedPipe: (uri: string, bytes: Uint8Array) => {
      pipes.add(uri);
      files.set(uri, { bytes: new Uint8Array(bytes), modified: 0 });
    },
    /** Makes every later `write` and `copy` throw before it creates anything, as a full disk does. */
    fill: () => {
      full = true;
    },
    /** Makes every later `write` keep this many bytes and throw nothing, as Android does on a nearly full disk: FileSystemFile.kt drops the count its FileChannel answers. */
    leave: (bytes: number) => {
      room = bytes;
    },
    /** Makes every later folder creation throw, as a store that cannot make one does. */
    refuseFolders: () => {
      folderless = true;
    },
  };
};
