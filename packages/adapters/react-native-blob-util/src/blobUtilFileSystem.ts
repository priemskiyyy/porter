import { PorterError } from "@priemskiyyy/porter";
import type {
  AdapterCommit,
  AttemptContext,
  FileMetadata,
  ReadContext,
  WriteRequest,
} from "@priemskiyyy/porter";
import type { BlobUtilFileSystemOptions } from "src/types/BlobUtilFileSystemOptions";
import type { BlobUtilFileSystemStorage } from "src/types/BlobUtilFileSystemStorage";
import type { BlobUtilLike, BlobUtilStatLike } from "src/types/BlobUtilLike";
import { DEFAULT_DIRECTORY, FILE_SCHEME } from "src/utils/constants/blobUtil";
import { discard } from "src/utils/discard";
import { getBlobUtilError } from "src/utils/getBlobUtilError";
import { getSourcePath } from "src/utils/getSourcePath";
import { getStagingPath } from "src/utils/getStagingPath";
import { isFolderPath } from "src/utils/isFolderPath";

// A file keeps no custom metadata, and the SDK reports no content type.
const getMetadata = ({
  size,
  lastModified,
}: BlobUtilStatLike): FileMetadata => ({
  size,
  contentType: null,
  modified: { at: lastModified },
  custom: {},
});

/**
 * A storage over the app's own files, in one folder of its document
 * directory, for a bare React Native app. A write stages the bytes in the
 * cache folder and moves them into place, so a crash never leaves half a
 * file; a file URI is copied natively, never loaded into JavaScript memory.
 *
 * @example
 * ```ts
 * import ReactNativeBlobUtil from "react-native-blob-util";
 *
 * const porter = new Porter({ storages: { drafts: blobUtilFileSystem({ sdk: ReactNativeBlobUtil }) } });
 * ```
 */
export const blobUtilFileSystem = <TSdk extends BlobUtilLike>({
  sdk,
  directory = DEFAULT_DIRECTORY,
}: BlobUtilFileSystemOptions<TSdk>): BlobUtilFileSystemStorage<TSdk> => {
  if (!isFolderPath(directory)) {
    throw new PorterError({
      code: "INVALID_CONFIGURATION",
      message:
        "directory must be a folder name or a path of them, with no empty, . or .. part, no backslash and no control character.",
    });
  }

  const getPath = (key: string) =>
    `${sdk.fs.dirs.DocumentDir}/${directory}/${key}`;

  // stat rejects a missing path, so existence is asked first; a folder is no file.
  const getFileStat = async (path: string) => {
    if (!(await sdk.fs.exists(path))) {
      return null;
    }

    const stat = await sdk.fs.stat(path);

    if (stat.type === "directory") {
      return null;
    }

    return stat;
  };

  // mkdir refuses a folder that exists, as it does once a concurrent write made it.
  const createFolder = async (path: string) => {
    try {
      await sdk.fs.mkdir(path);
    } catch (error) {
      if (!(await sdk.fs.isDir(path))) {
        throw error;
      }
    }
  };

  const stage = async (
    { source }: WriteRequest<"uri" | "bytes">,
    staged: string,
  ) => {
    // Bytes are in memory, so only the store can fail to stage them.
    if (source.kind === "bytes") {
      try {
        await sdk.fs.writeFile(staged, Array.from(source.bytes), "ascii");
      } catch (error) {
        throw getBlobUtilError(error, "PROVIDER");
      }

      return;
    }

    // A path was checked to hold a file, so a failed copy is the store's; any
    // other URI the SDK resolves itself.
    const path = await getSourcePath(sdk, source.uri);

    try {
      await sdk.fs.cp(path, staged);
    } catch (error) {
      throw getBlobUtilError(
        error,
        path.startsWith("/") ? "PROVIDER" : "SOURCE_UNREADABLE",
      );
    }
  };

  // An iOS asset the SDK cannot resolve is copied to nothing, and answered as done.
  const getStagedStat = async (staged: string) => {
    try {
      return await sdk.fs.stat(staged);
    } catch (error) {
      throw getBlobUtilError(error, "SOURCE_UNREADABLE");
    }
  };

  const run = async (
    request: WriteRequest<"uri" | "bytes">,
    { signal, clock, stage: enter, progress, effect }: AttemptContext,
  ): Promise<AdapterCommit> => {
    const destination = getPath(request.key);

    // unlink deletes a folder with everything in it, so a key that names one is refused.
    if (await sdk.fs.isDir(destination)) {
      throw new PorterError({
        code: "ALREADY_EXISTS",
        message: "A folder already exists at this key.",
      });
    }

    const staged = getStagingPath(sdk, () => clock.random());

    try {
      await stage(request, staged);

      if (signal.aborted) {
        throw new PorterError({ code: "CANCELLED" });
      }

      enter("transferring");

      const stat = await getStagedStat(staged);

      progress(stat.size, stat.size);
      await createFolder(destination.slice(0, destination.lastIndexOf("/")));

      if (signal.aborted) {
        throw new PorterError({ code: "CANCELLED" });
      }

      effect("unknown");

      // iOS refuses to move onto an existing file, so the old one goes first.
      if (await sdk.fs.exists(destination)) {
        await sdk.fs.unlink(destination);
      }

      await sdk.fs.mv(staged, destination);

      return { metadata: getMetadata(stat) };
    } catch (error) {
      await discard(sdk, staged);

      throw getBlobUtilError(error, "PROVIDER");
    }
  };

  const storage: BlobUtilFileSystemStorage<TSdk> = {
    name: "react-native-blob-util",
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
        const stat = await getFileStat(getPath(key));

        if (stat === null) {
          return null;
        }

        return getMetadata(stat);
      },
      read: async (key: string, { size }: ReadContext) => {
        const path = getPath(key);
        const stat = await getFileStat(path);

        if (stat === null) {
          return null;
        }

        if (stat.size > size.maximum) {
          throw new PorterError({ code: "SIZE_LIMIT" });
        }

        // The SDK answers each byte as a signed number; a Uint8Array wraps it back.
        return Uint8Array.from(await sdk.fs.readFile(path, "ascii"));
      },
      remove: async (key) => {
        const path = getPath(key);

        if ((await getFileStat(path)) === null) {
          return "missing";
        }

        await sdk.fs.unlink(path);

        return "removed";
      },
      access: async (key) => {
        const path = getPath(key);

        if ((await getFileStat(path)) === null) {
          return null;
        }

        const encoded = path.split("/").map(encodeURIComponent).join("/");

        return { uri: `${FILE_SCHEME}${encoded}`, expires: null };
      },
    },
  };

  return Object.freeze(storage);
};
