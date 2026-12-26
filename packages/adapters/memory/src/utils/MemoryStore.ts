import { PorterError } from "@priemskiyyy/porter";
import type { FileMetadata, WriteMode } from "@priemskiyyy/porter";

type StoredFile = { bytes: Uint8Array<ArrayBuffer>; metadata: FileMetadata };

type Quota = { bytes: number; files: number };

// Holds the files of one memory storage within its quota. A write is checked
// and committed in one synchronous step, so `create` is enforced exactly.
export class MemoryStore {
  #quota: Quota;
  #files = new Map<string, StoredFile>();
  #bytes = 0;

  constructor(quota: Quota) {
    this.#quota = quota;
  }

  get = (key: string) => this.#files.get(key) ?? null;

  put = (
    key: string,
    bytes: Uint8Array<ArrayBuffer>,
    mode: WriteMode,
    metadata: FileMetadata,
  ) => {
    const existing = this.#files.get(key);

    if (mode === "create" && existing !== undefined) {
      throw new PorterError({ code: "ALREADY_EXISTS" });
    }

    const bytesAfter =
      this.#bytes - (existing?.bytes.length ?? 0) + bytes.length;

    const filesAfter = this.#files.size + (existing === undefined ? 1 : 0);

    if (bytesAfter > this.#quota.bytes || filesAfter > this.#quota.files) {
      throw new PorterError({ code: "QUOTA_EXCEEDED" });
    }

    this.#files.set(key, Object.freeze({ bytes, metadata }));
    this.#bytes = bytesAfter;
  };

  delete = (key: string) => {
    const existing = this.#files.get(key);

    if (existing === undefined) {
      return false;
    }

    this.#files.delete(key);
    this.#bytes -= existing.bytes.length;

    return true;
  };
}
