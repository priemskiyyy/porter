import { PorterError } from "@priemskiyyy/porter";
import type {
  AdapterCommit,
  AttemptContext,
  FileMetadata,
  ReadContext,
  WriteRequest,
} from "@priemskiyyy/porter";

import type {
  ExpoFileLike,
  ExpoFileSystemLike,
} from "src/types/ExpoFileSystemLike";
import type { ExpoFileSystemOptions } from "src/types/ExpoFileSystemOptions";
import type { ExpoFileSystemStorage } from "src/types/ExpoFileSystemStorage";
import { DEFAULT_DIRECTORY } from "src/utils/constants/expo";
import { discard } from "src/utils/discard";
import { getExpoError } from "src/utils/getExpoError";
import { getStagingFile } from "src/utils/getStagingFile";
import { isFolderPath } from "src/utils/isFolderPath";

// A file keeps no custom metadata, and its type comes from its extension.
const getMetadata = (file: ExpoFileLike): FileMetadata => ({
  size: file.size,
  contentType: file.type === "" ? null : file.type,
  modified:
    file.modificationTime === null ? null : { at: file.modificationTime },
  custom: {},
});

/**
 * A storage over the app's own files, in one folder of its document
 * directory. A write stages the bytes in the cache folder and moves them into
 * place, so a crash never leaves half a file; a file URI is copied natively,
 * never loaded into JavaScript memory.
 *
 * @example
 * ```ts
 * import * as FileSystem from "expo-file-system";
 *
 * const porter = new Porter({ storages: { drafts: expoFileSystem({ sdk: FileSystem }) } });
 * ```
 */
export const expoFileSystem = <TSdk extends ExpoFileSystemLike>({
  sdk,
  directory = DEFAULT_DIRECTORY,
}: ExpoFileSystemOptions<TSdk>): ExpoFileSystemStorage<TSdk> => {
  if (!isFolderPath(directory)) {
    throw new PorterError({
      code: "INVALID_CONFIGURATION",
      message:
        "directory must be a folder name or a path of them, with no empty, . or .. part, no backslash and no control character.",
    });
  }

  const getFile = (key: string) =>
    new sdk.File(sdk.Paths.document.uri, directory, ...key.split("/"));

  const stage = async (
    { source }: WriteRequest<"uri" | "bytes">,
    staged: ExpoFileLike,
  ) => {
    // Bytes are in memory, so only the store can fail to stage them.
    if (source.kind === "bytes") {
      try {
        staged.write(source.bytes);
      } catch (error) {
        throw getExpoError(error, "PROVIDER");
      }

      return;
    }

    const file = new sdk.File(source.uri);

    try {
      await file.copy(staged);
    } catch (error) {
      throw getExpoError(error, file.exists ? "PROVIDER" : "SOURCE_UNREADABLE");
    }
  };

  const run = async (
    request: WriteRequest<"uri" | "bytes">,
    { signal, clock, stage: enter, progress, effect }: AttemptContext,
  ): Promise<AdapterCommit> => {
    const destination = getFile(request.key);

    // iOS deletes a folder that a move overwrites, so a key that names one is refused.
    if (new sdk.Directory(destination.uri).exists) {
      throw new PorterError({
        code: "ALREADY_EXISTS",
        message: "A folder already exists at this key.",
      });
    }

    const staged = getStagingFile(sdk, clock.random);

    try {
      await stage(request, staged);
      enter("transferring");
      progress(staged.size, staged.size);

      if (signal.aborted) {
        throw new PorterError({ code: "CANCELLED" });
      }

      new sdk.Directory(
        sdk.Paths.document.uri,
        directory,
        ...request.key.split("/").slice(0, -1),
      ).create({
        intermediates: true,
        idempotent: true,
      });
      effect("unknown");
      await staged.move(destination, { overwrite: true });
    } catch (error) {
      discard(staged);

      throw getExpoError(error, "PROVIDER");
    }

    return {
      metadata: getMetadata(getFile(request.key)),
    };
  };

  const storage: ExpoFileSystemStorage<TSdk> = {
    name: "expo-file-system",
    native: sdk,
    operations: {
      write: {
        sources: ["uri", "bytes"],
        modes: ["upsert"],
        createSession: (request) => ({
          run: (context) => run(request, context),
        }),
      },
      stat: async (key) => {
        const file = getFile(key);

        if (!file.exists) {
          return null;
        }

        return getMetadata(file);
      },
      read: async (key: string, { size }: ReadContext) => {
        const file = getFile(key);

        if (!file.exists) {
          return null;
        }

        if (file.size > size.maximum) {
          throw new PorterError({ code: "SIZE_LIMIT" });
        }

        return file.bytes();
      },
      remove: async (key) => {
        const file = getFile(key);

        if (!file.exists) {
          return "missing";
        }

        file.delete();

        return "removed";
      },
      access: async (key) => {
        const file = getFile(key);

        if (!file.exists) {
          return null;
        }

        return { uri: file.uri, expires: null };
      },
    },
  };

  return Object.freeze(storage);
};
