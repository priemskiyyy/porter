import type { FileSystemDirectoryHandleLike } from "src/types/FileSystemDirectoryHandleLike";
import type { FileSystemFileHandleLike } from "src/types/FileSystemFileHandleLike";
import type { StorageManagerLike } from "src/types/StorageManagerLike";

type FileEntry = {
  kind: "file";
  bytes: Uint8Array<ArrayBuffer>;
  modified: number;
  /** Counts the closes that replaced the bytes, which a File made earlier can no longer read. */
  version: number;
};

type DirectoryEntry = { kind: "directory"; children: Map<string, Entry> };

type Entry = FileEntry | DirectoryEntry;

type FakeOptions = {
  /** Bytes one writable may buffer before a write rejects with QuotaExceededError. */
  quota?: number | undefined;
  /** The DOMException name getDirectory() rejects with, as a browser that withholds storage does. */
  refuse?: string | null | undefined;
  /** False for Safari before 26, whose file handles have no createWritable(). */
  writable?: boolean | undefined;
  /** The DOMException name createWritable() rejects with, and removeEntry() with NoModificationAllowedError, as a file whose sync access handle is open does. */
  lock?: string | null | undefined;
  /** The DOMException name a File rejects its read with once a close replaced its bytes: NotReadableError in Chromium, AbortError in Firefox. */
  stale?: string | undefined;
};

// As Chromium 153 guesses a File's type (section 2.3.1 leaves it to the
// browser): from the extension, and empty for a name without one.
const TYPES: Record<string, string> = {
  bin: "application/octet-stream",
  jpg: "image/jpeg",
  txt: "text/plain",
};

const getType = (name: string) => {
  if (!name.includes(".")) {
    return "";
  }

  return TYPES[name.slice(name.lastIndexOf(".") + 1)] ?? "";
};

const fail = (name: string) => new DOMException(`The fake's ${name}.`, name);

// Modelled on the File System Standard, Living Standard of 15 March 2026:
// getDirectory() (section 3); getDirectoryHandle(), getFileHandle() and
// removeEntry() with their NotFoundError and TypeMismatchError (sections
// 2.4.2 to 2.4.4); getFile() (2.3.1), whose File stops being readable once a
// close replaced the bytes it was made from, as in Chromium and Firefox (WebKit
// reads torn bytes instead, which is not modelled); createWritable() with an
// empty buffer (2.3.2); and a writable, built on a real WritableStream, whose
// buffer replaces the file only on close, is discarded by abort, and rejects a
// write past the quota with QuotaExceededError, leaving the buffer as it was
// (2.5). Permissions and name validity are not modelled.
export const createFakeStorageManager = ({
  quota = Number.POSITIVE_INFINITY,
  refuse = null,
  writable = true,
  lock = null,
  stale = "NotReadableError",
}: FakeOptions = {}) => {
  const root: DirectoryEntry = {
    kind: "directory",
    children: new Map<string, Entry>(),
  };

  const calls: string[] = [];
  let refused = refuse;
  let time = 1_000;
  let onRead: (() => void) | null = null;
  let vanishing = false;
  let hidden = 0;

  const locate = (path: string[]) =>
    path.reduce<Entry | null>((entry, name) => {
      if (entry?.kind !== "directory") {
        return null;
      }

      return entry.children.get(name) ?? null;
    }, root);

  const getDirectory = (path: string[]) => {
    const entry = locate(path);

    if (entry?.kind !== "directory") {
      throw fail("NotFoundError");
    }

    return entry;
  };

  const createWritable = (path: string[], entry: FileEntry) => {
    let buffer = new Uint8Array(0);

    const stream = new WritableStream<Uint8Array>({
      write: (chunk) => {
        calls.push(`write:${path.join("/")}:${chunk.byteLength}`);

        if (buffer.byteLength + chunk.byteLength > quota) {
          throw fail("QuotaExceededError");
        }

        const next = new Uint8Array(buffer.byteLength + chunk.byteLength);

        next.set(buffer);
        next.set(chunk, buffer.byteLength);
        buffer = next;
      },
      close: () => {
        calls.push(`close:${path.join("/")}`);
        time += 1;
        entry.bytes = buffer;
        entry.modified = time;
        entry.version += 1;

        if (vanishing) {
          getDirectory(path.slice(0, -1)).children.delete(path.at(-1) ?? "");
        }
      },
      abort: () => {
        calls.push(`abort:${path.join("/")}`);
      },
    });

    // write() takes a writer, writes one chunk and releases it (section 2.5.1).
    return Object.assign(stream, {
      write: (data: Uint8Array) => {
        const writer = stream.getWriter();
        const written = writer.write(new Uint8Array(data));

        writer.releaseLock();

        return written;
      },
    });
  };

  const createFileHandle = (path: string[]): FileSystemFileHandleLike => {
    const getFile = async () => {
      calls.push(`getFile:${path.join("/")}`);

      const entry = locate(path);

      if (entry?.kind !== "file") {
        throw fail("NotFoundError");
      }

      const file = new File([entry.bytes], path.at(-1) ?? "", {
        type: getType(path.at(-1) ?? ""),
        lastModified: entry.modified,
      });

      const { version } = entry;

      // Records a read of the bytes, so a test sees whether one happened.
      return Object.assign(file, {
        arrayBuffer: () => {
          calls.push(`read:${path.join("/")}`);
          onRead?.();

          if (locate(path) !== entry || entry.version !== version) {
            return Promise.reject(fail(stale));
          }

          return File.prototype.arrayBuffer.call(file);
        },
      });
    };

    if (!writable) {
      return { getFile };
    }

    return {
      getFile,
      createWritable: async () => {
        calls.push(`createWritable:${path.join("/")}`);

        const entry = locate(path);

        if (entry?.kind !== "file") {
          throw fail("NotFoundError");
        }

        if (lock !== null) {
          throw fail(lock);
        }

        return createWritable(path, entry);
      },
    };
  };

  const createDirectoryHandle = (
    path: string[],
  ): FileSystemDirectoryHandleLike => ({
    getDirectoryHandle: async (name, { create = false } = {}) => {
      calls.push(`getDirectoryHandle:${[...path, name].join("/")}`);

      const directory = getDirectory(path);
      const child = directory.children.get(name);

      if (child?.kind === "file") {
        throw fail("TypeMismatchError");
      }

      if (child === undefined && !create) {
        throw fail("NotFoundError");
      }

      if (child === undefined) {
        directory.children.set(name, {
          kind: "directory",
          children: new Map<string, Entry>(),
        });
      }

      return createDirectoryHandle([...path, name]);
    },
    getFileHandle: async (name, { create = false } = {}) => {
      calls.push(`getFileHandle:${[...path, name].join("/")}`);

      const directory = getDirectory(path);
      const child = directory.children.get(name);

      if (child?.kind === "directory") {
        throw fail("TypeMismatchError");
      }

      if (hidden > 0 && !create) {
        hidden -= 1;

        throw fail("NotFoundError");
      }

      if (child === undefined && !create) {
        throw fail("NotFoundError");
      }

      if (child === undefined) {
        time += 1;
        directory.children.set(name, {
          kind: "file",
          bytes: new Uint8Array(0),
          modified: time,
          version: 0,
        });
      }

      return createFileHandle([...path, name]);
    },
    removeEntry: async (name) => {
      calls.push(`removeEntry:${[...path, name].join("/")}`);

      const directory = getDirectory(path);
      const child = directory.children.get(name);

      if (child === undefined) {
        throw fail("NotFoundError");
      }

      if (child.kind === "directory" && child.children.size > 0) {
        throw fail("InvalidModificationError");
      }

      if (child.kind === "file" && lock !== null) {
        throw fail("NoModificationAllowedError");
      }

      directory.children.delete(name);
    },
  });

  const sdk: StorageManagerLike = {
    getDirectory: async () => {
      calls.push("getDirectory");

      if (refused !== null) {
        throw fail(refused);
      }

      return createDirectoryHandle([]);
    },
  };

  // Creates the folders of a path, then the file at its end.
  const seed = (path: string, bytes: Uint8Array) => {
    const names = path.split("/");

    const directory = names.slice(0, -1).reduce((parent, name) => {
      const child = parent.children.get(name);

      if (child?.kind === "directory") {
        return child;
      }

      const created: DirectoryEntry = {
        kind: "directory",
        children: new Map<string, Entry>(),
      };

      parent.children.set(name, created);

      return created;
    }, root);

    directory.children.set(names.at(-1) ?? "", {
      kind: "file",
      bytes: new Uint8Array(bytes),
      modified: 0,
      version: 0,
    });
  };

  const read = (path: string) => {
    const entry = locate(path.split("/"));

    if (entry?.kind !== "file") {
      return null;
    }

    return entry.bytes;
  };

  return {
    sdk,
    calls,
    seed,
    read,
    /** Makes the next lookups of a file answer NotFoundError although it is there, as Chromium does while a close replaces it. */
    hide: (lookups: number) => {
      hidden = lookups;
    },
    /** Makes every later getDirectory() reject with this DOMException name. */
    refuse: (name: string) => {
      refused = name;
    },
    /** Removes every later file as soon as its write closed, as another tab may. */
    removeOnClose: () => {
      vanishing = true;
    },
    /** Runs when a File's bytes are about to be read, after its getFile() answered: the moment a write can commit in between. */
    beforeRead: (callback: () => void) => {
      onRead = callback;
    },
  };
};
