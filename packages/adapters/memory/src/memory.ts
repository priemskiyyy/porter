import { PorterError } from "@priemskiyyy/porter";
import type {
  AdapterCommit,
  AttemptContext,
  ReadContext,
  WriteRequest,
} from "@priemskiyyy/porter";
import type { MemoryOptions } from "src/types/MemoryOptions";
import type { MemoryStorage } from "src/types/MemoryStorage";
import {
  DEFAULT_QUOTA_BYTES,
  DEFAULT_QUOTA_FILES,
} from "src/utils/constants/limits";
import { MemoryStore } from "src/utils/MemoryStore";
import { readSource } from "src/utils/readSource";

/**
 * A storage that keeps its files in memory, for tests, demos and drafts that
 * need not outlive the page. Nothing is shared between two memory storages,
 * and nothing survives a reload.
 *
 * @example
 * ```ts
 * const porter = new Porter({ storages: { drafts: memory({ quota: { bytes: 1_048_576 } }) } });
 * ```
 */
export const memory = ({ quota }: MemoryOptions = {}): MemoryStorage => {
  const limit = {
    bytes: quota?.bytes ?? DEFAULT_QUOTA_BYTES,
    files: quota?.files ?? DEFAULT_QUOTA_FILES,
  };

  // NaN compares false against every count, which would switch the quota off.
  if (!(
    Number.isFinite(limit.bytes) &&
    limit.bytes >= 0 &&
    Number.isFinite(limit.files) &&
    limit.files >= 0
  )) {
    throw new PorterError({
      code: "INVALID_CONFIGURATION",
      message:
        "quota.bytes and quota.files must be finite numbers of zero or more.",
    });
  }

  const store = new MemoryStore(limit);

  const run = async (
    { key, mode, source, metadata }: WriteRequest<"bytes" | "blob">,
    { signal, stage, progress, clock }: AttemptContext,
  ): Promise<AdapterCommit> => {
    // A Blob is read whole, so one that can never fit is refused first.
    if (source.size > limit.bytes) {
      throw new PorterError({ code: "QUOTA_EXCEEDED" });
    }

    const bytes = await readSource(source);

    stage("transferring");
    progress(bytes.length, bytes.length);

    if (signal.aborted) {
      throw new PorterError({ code: "CANCELLED" });
    }

    const stored = Object.freeze({
      size: bytes.length,
      contentType: metadata.contentType,
      modified: Object.freeze({ at: clock.now() }),
      custom: metadata.custom,
    });

    store.put(key, bytes, mode, stored);

    return { metadata: stored };
  };

  const storage: MemoryStorage = {
    name: "memory",
    native: null,
    operations: {
      write: {
        sources: ["bytes", "blob"],
        modes: ["create", "upsert"],
        createSession: (request) => ({
          run: (context) => run(request, context),
        }),
      },
      stat: async (key: string) => store.get(key)?.metadata ?? null,
      read: async (key: string, { size }: ReadContext) => {
        const file = store.get(key);

        if (file === null) {
          return null;
        }

        if (file.bytes.length > size.maximum) {
          throw new PorterError({ code: "SIZE_LIMIT" });
        }

        return new Uint8Array(file.bytes);
      },
      remove: async (key: string) => {
        if (!store.delete(key)) {
          return "missing";
        }

        return "removed";
      },
      access: async (key: string) => {
        const file = store.get(key);

        if (file === null) {
          return null;
        }

        // React Native builds a Blob from strings and Blobs only, and has no object URLs to hand out.
        try {
          const uri = URL.createObjectURL(
            new Blob([file.bytes], { type: file.metadata.contentType ?? "" }),
          );

          return {
            uri,
            expires: null,
            release: () => URL.revokeObjectURL(uri),
          };
        } catch (error) {
          throw new PorterError({
            code: "UNSUPPORTED",
            message: "This platform cannot make an object URL from bytes.",
            cause: error instanceof Error ? error : undefined,
          });
        }
      },
    },
  };

  return Object.freeze(storage);
};
