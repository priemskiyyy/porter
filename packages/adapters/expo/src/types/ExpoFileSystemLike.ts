/** The upload options the transport passes to an upload task. */
export type ExpoUploadOptionsLike = {
  httpMethod?: "POST" | "PUT" | "PATCH";
  uploadType?: number;
  headers?: Record<string, string>;
  fieldName?: string;
  mimeType?: string | undefined;
  parameters?: Record<string, string>;
  onProgress?: (data: { bytesSent: number; totalBytes: number }) => void;
  signal?: AbortSignal;
  /** iOS only: a background session, the default, sends a request again once its connection closes unanswered. */
  sessionType?: "background" | "foreground";
};

type UploadTaskLike = {
  uploadAsync(): Promise<{
    status: number;
    headers: Record<string, string>;
    body: string;
  }>;
  cancel(): void;
};

type FileHandleLike = {
  offset: number | null;
  /** The bytes in SDK 57, and a promise of them in 58. */
  readBytes(length: number): Uint8Array | Promise<Uint8Array>;
  close(): void;
};

type ExpoPathLike = ExpoFileLike | ExpoDirectoryLike;

/** The part of expo-file-system's `File` the adapter uses. */
export type ExpoFileLike = {
  uri: string;
  exists: boolean;
  size: number;
  type: string;
  modificationTime: number | null;
  bytes(): Promise<Uint8Array>;
  /** Over when it returns in SDK 57, and when its promise settles in 58. */
  write(content: Uint8Array): void | Promise<void>;
  delete(): void;
  copy(destination: ExpoPathLike): Promise<void>;
  move(
    destination: ExpoPathLike,
    options?: { overwrite?: boolean },
  ): Promise<void>;
  open(mode?: string): FileHandleLike;
  createUploadTask(
    url: string,
    options?: ExpoUploadOptionsLike,
  ): UploadTaskLike;
};

/** The part of expo-file-system's `Directory` the adapter uses. */
export type ExpoDirectoryLike = {
  uri: string;
  exists: boolean;
  create(options?: { intermediates?: boolean; idempotent?: boolean }): void;
  delete(): void;
};

/**
 * The part of the expo-file-system module the adapter uses: the modern File
 * and Directory classes, since SDK 57. Porter never imports it; pass the module
 * your app already has.
 *
 * @example
 * ```ts
 * import * as FileSystem from "expo-file-system";
 *
 * const drafts = expoFileSystem({ sdk: FileSystem, directory: "drafts" });
 * ```
 */
export type ExpoFileSystemLike = {
  // URIs only: the SDK's own classes are accepted too, and a constructor's
  // parameters must fit exactly.
  File: new (...uris: string[]) => ExpoFileLike;
  Directory: new (...uris: string[]) => ExpoDirectoryLike;
  Paths: { document: ExpoDirectoryLike; cache: ExpoDirectoryLike };
  FileMode: { ReadOnly: string };
  UploadType: { BINARY_CONTENT: number; MULTIPART: number };
};
