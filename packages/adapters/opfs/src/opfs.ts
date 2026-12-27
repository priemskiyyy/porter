import { PorterError } from "@priemskiyyy/porter";
import type {
  AdapterCommit,
  AttemptContext,
  FileMetadata,
  ReadContext,
  WriteRequest,
} from "@priemskiyyy/porter";
import type { FileSystemFileHandleLike } from "src/types/FileSystemFileHandleLike";
import type { FileSystemWritableFileStreamLike } from "src/types/FileSystemWritableFileStreamLike";
import type { OpfsOptions } from "src/types/OpfsOptions";
import type { OpfsStorage } from "src/types/OpfsStorage";
import type { StorageManagerLike } from "src/types/StorageManagerLike";
import { DEFAULT_DIRECTORY } from "src/utils/constants/opfs";
import { getExistingFile } from "src/utils/getExistingFile";
import { getFileName } from "src/utils/getFileName";
import { getLockError } from "src/utils/getLockError";
import { getMetadata } from "src/utils/getMetadata";
import { getOpfsError } from "src/utils/getOpfsError";
import { getUnlessMissing } from "src/utils/getUnlessMissing";
import { isFolderName } from "src/utils/isFolderName";
import { retryAfterRace } from "src/utils/retryAfterRace";
import { throwIfCancelled } from "src/utils/throwIfCancelled";
import { writeSource } from "src/utils/writeSource";

/**
 * A durable browser storage over the origin private file system, in one
 * folder of it. A write goes through `createWritable()`, whose bytes land only
 * when it closes, so a crash or a cancel leaves the old file, never half a
 * new one; a Blob is streamed, never loaded whole.
 *
 * @example
 * ```ts
 * const porter = new Porter({ storages: { drafts: opfs({ sdk: navigator.storage }) } });
 * ```
 */
export const opfs = <TSdk extends StorageManagerLike>({
  sdk,
  directory = DEFAULT_DIRECTORY,
}: OpfsOptions<TSdk>): OpfsStorage<TSdk> => {
  if (!isFolderName(directory)) {
    throw new PorterError({
      code: "INVALID_CONFIGURATION",
      message:
        "directory must be one folder name, not empty, . or .., with no slash, backslash or control character.",
    });
  }

  // A page outside a secure context has no storage manager, and some browsers reject the root: neither has a file system to use.
  const getRoot = async () => {
    try {
      return await sdk.getDirectory();
    } catch (thrown) {
      throw new PorterError({
        code: "UNSUPPORTED",
        message: "This browser has no origin private file system to open.",
        cause: thrown instanceof Error ? thrown : undefined,
      });
    }
  };

  // Only a write creates the folders of its key.
  const getFolder = async (key: string, create: boolean) => {
    let folder = await getRoot();

    for (const name of [directory, ...key.split("/").slice(0, -1)]) {
      folder = await folder.getDirectoryHandle(name, { create });
    }

    return folder;
  };

  const getFile = async (key: string) => {
    const folder = await getFolder(key, false);
    const handle = await folder.getFileHandle(getFileName(key));

    return handle.getFile();
  };

  const removeQuietly = async (
    folder: Awaited<ReturnType<typeof getFolder>>,
    key: string,
  ) => {
    try {
      await folder.removeEntry(getFileName(key));

      return true;
    } catch {
      return false;
    }
  };

  // The file is stored once `close()` resolved. Another tab may remove it right
  // after that, which takes the answer about it and not the write.
  const getWrittenMetadata = async (
    handle: FileSystemFileHandleLike,
    size: number,
  ): Promise<FileMetadata> => {
    try {
      return getMetadata(await handle.getFile());
    } catch {
      return { size, contentType: null, modified: null, custom: {} };
    }
  };

  const write = async (
    { key, source }: WriteRequest<"bytes" | "blob">,
    { signal, stage, progress, effect }: AttemptContext,
  ): Promise<AdapterCommit> => {
    const folder = await getFolder(key, true);
    const existing = await getExistingFile(folder, getFileName(key));

    throwIfCancelled(signal);

    // Creating the handle leaves an empty file at a new key before any byte lands.
    if (existing === null) {
      effect("unknown");
    }

    const handle =
      existing ??
      (await folder.getFileHandle(getFileName(key), { create: true }));

    if (handle.createWritable === undefined) {
      // The empty file just made is taken back, so nothing is left at the key.
      if (existing === null && (await removeQuietly(folder, key))) {
        effect("none");
      }

      throw new PorterError({
        code: "UNSUPPORTED",
        message: "This browser cannot write a file atomically.",
      });
    }

    let writable: FileSystemWritableFileStreamLike;

    try {
      writable = await handle.createWritable();
    } catch (thrown) {
      throw getLockError(thrown);
    }

    stage("transferring");

    try {
      await writeSource(source, writable, { signal, progress });
      throwIfCancelled(signal);
    } catch (error) {
      await writable.abort();

      throw error;
    }

    effect("unknown");
    await writable.close();

    return { metadata: await getWrittenMetadata(handle, source.size) };
  };

  const run = async (
    request: WriteRequest<"bytes" | "blob">,
    context: AttemptContext,
  ) => {
    try {
      return await write(request, context);
    } catch (error) {
      throw getOpfsError(error);
    }
  };

  const storage: OpfsStorage<TSdk> = {
    name: "opfs",
    native: sdk,
    operations: {
      write: {
        sources: ["bytes", "blob"],
        modes: ["upsert"],
        createSession: (request) => ({
          run: (context) => run(request, context),
        }),
      },
      stat: (key) =>
        getUnlessMissing(async () =>
          getMetadata(await retryAfterRace(() => getFile(key))),
        ),
      read: (key: string, { size }: ReadContext) =>
        getUnlessMissing(() =>
          retryAfterRace(async () => {
            const file = await getFile(key);

            if (file.size > size.maximum) {
              throw new PorterError({ code: "SIZE_LIMIT" });
            }

            return new Uint8Array(await file.arrayBuffer());
          }),
        ),
      remove: async (key) => {
        const removed = await getUnlessMissing(async (): Promise<"removed"> => {
          const folder = await getFolder(key, false);

          // Asked first, so a key that names a folder never removes it.
          await folder.getFileHandle(getFileName(key));
          await folder.removeEntry(getFileName(key));

          return "removed";
        });

        return removed ?? "missing";
      },
      access: (key) =>
        getUnlessMissing(async () => {
          const file = await retryAfterRace(() => getFile(key));
          const uri = URL.createObjectURL(file);

          return {
            uri,
            expires: null,
            release: () => URL.revokeObjectURL(uri),
          };
        }),
    },
  };

  return Object.freeze(storage);
};
