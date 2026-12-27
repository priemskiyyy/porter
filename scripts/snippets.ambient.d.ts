// Names a documentation example may use without declaring them. They stand
// for the reader's own application, its API client and what its pickers hand
// over.
import type {
  FileMetadata,
  HttpRequest,
  HttpResponse,
  Porter,
  StorageAdapter,
  StorageOperations,
  TerminalTransferState,
  Transfer,
  WriteMode,
} from "@priemskiyyy/porter";
import type { HttpStorage } from "@priemskiyyy/porter-http";
import type { MemoryStorage } from "@priemskiyyy/porter-memory";
import type { FirebaseOptions } from "firebase/app";
import type { ReactNode } from "react";

type Intent = {
  key: string;
  mode: WriteMode;
  size: number | null;
  contentType: string | null;
  custom: Record<string, string>;
};

type Signal = { signal: AbortSignal };

declare global {
  /** The application's own API client, which signs and confirms uploads. */
  const api: {
    uploads: {
      sign: (
        intent: Intent,
        options: Signal,
      ) => Promise<{ request: HttpRequest }>;
      presign: (
        intent: Intent,
        options: Signal,
      ) => Promise<{ request: HttpRequest }>;
      resumable: (intent: Intent, options: Signal) => Promise<{ url: string }>;
      confirm: (
        receipt: { intent: Intent; response: HttpResponse },
        options: Signal,
      ) => Promise<FileMetadata>;
      multipart: {
        create: (
          intent: Intent,
          options: Signal,
        ) => Promise<{ uploadId: string }>;
        signPart: (
          part: {
            intent: Intent;
            uploadId: string;
            partNumber: number;
            size: number;
          },
          options: Signal,
        ) => Promise<{ request: HttpRequest }>;
        complete: (
          receipt: {
            intent: Intent;
            uploadId: string;
            parts: Array<{ partNumber: number; etag: string }>;
          },
          options: Signal,
        ) => Promise<FileMetadata>;
        abort: (upload: { intent: Intent; uploadId: string }) => Promise<void>;
      };
    };
    files: {
      head: (key: string, options: Signal) => Promise<FileMetadata | null>;
    };
    notes: {
      put: (key: string, bytes: Uint8Array, options: Signal) => Promise<void>;
    };
  };
  /** A file the user picked in a browser. */
  const picked: File;
  /** A file an Expo picker handed over. */
  const asset: { uri: string; name: string; mimeType: string; size: number };
  /** The application's own rendering. */
  const render: (value: string | object) => void;
  /** The application's Porter: uploads through its backend, and drafts in memory. */
  const porter: Porter<{
    photos: HttpStorage<"blob" | "bytes", "create">;
    drafts: MemoryStorage;
  }>;
  /** A transfer a write returned. */
  const transfer: Transfer;
  /** How a transfer ended. */
  const outcome: TerminalTransferState;
  /** Ids of the application's own, which make safe keys. */
  const albumId: string;
  const photoId: string;
  /** The SDK and the adapter that a skill writes, and the fake it is tested with. */
  type BucketLike = object;
  const bucket: (
    sdk: BucketLike,
  ) => StorageAdapter<object | null, StorageOperations>;
  /** The adapter a page is writing. */
  const notes: () => StorageAdapter<object | null, StorageOperations>;
  /** The signed-in session, with its bearer token. */
  const session: { token: string; access_token: string };
  const projectId: string;
  const firebaseConfig: FirebaseOptions;
  const SUPABASE_URL: string;
  const SUPABASE_PUBLISHABLE_KEY: string;
  /** The application's root component. */
  const Application: () => ReactNode;
}
