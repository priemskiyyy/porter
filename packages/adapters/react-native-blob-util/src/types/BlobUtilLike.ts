/** What the SDK's `fs.stat` answers about a path. */
export type BlobUtilStatLike = {
  size: number;
  /** Epoch milliseconds. */
  lastModified: number;
  /** `asset` is a file bundled with the app, which version 1 names. */
  type: "directory" | "file" | "asset";
};

/** One part of a multipart body: a field, or a file when it has a `filename`. */
export type BlobUtilFormPartLike = {
  name: string;
  /** The field's value, or a file path passed through `wrap`. */
  data: string;
  filename?: string;
  type?: string;
};

type FetchBlobResponseLike = {
  info: () => { status: number; headers: Record<string, string> };
  text: () => string | Promise<string>;
};

type StatefulPromiseLike = Promise<FetchBlobResponseLike> & {
  uploadProgress: (callback: (sent: number, total: number) => void) => void;
  cancel: () => void;
};

/**
 * The part of the react-native-blob-util default export the adapter uses:
 * `fetch`, `wrap` and `fs` of version 0.25 and of version 1. Porter never imports it; pass the
 * module your app already links.
 *
 * @example
 * ```ts
 * import ReactNativeBlobUtil from "react-native-blob-util";
 *
 * const drafts = blobUtilFileSystem({ sdk: ReactNativeBlobUtil, directory: "drafts" });
 * ```
 */
export type BlobUtilLike = {
  fetch: (
    method: "PUT" | "POST",
    url: string,
    headers: Record<string, string>,
    body: string | BlobUtilFormPartLike[],
  ) => StatefulPromiseLike;
  wrap: (path: string) => string;
  fs: {
    dirs: { DocumentDir: string; CacheDir: string };
    exists: (path: string) => Promise<boolean>;
    isDir: (path: string) => Promise<boolean>;
    stat: (path: string) => Promise<BlobUtilStatLike>;
    readFile: (path: string, encoding: "ascii") => Promise<number[]>;
    writeFile: (
      path: string,
      data: number[],
      encoding: "ascii",
    ) => Promise<number | void>;
    /** Version 0.25 answers `true` and version 1 nothing. A failure rejects in both. */
    cp: (path: string, destination: string) => Promise<boolean | void>;
    mv: (path: string, destination: string) => Promise<boolean | void>;
    mkdir: (path: string) => Promise<void>;
    unlink: (path: string) => Promise<void>;
    slice: (
      path: string,
      destination: string,
      start: number,
      end: number,
    ) => Promise<string | void>;
  };
};
