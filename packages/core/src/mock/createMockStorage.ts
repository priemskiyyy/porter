import type { HeldAttempt } from "src/mock/types/HeldAttempt";
import type { MockAttempt } from "src/mock/types/MockAttempt";
import type { MockFile } from "src/mock/types/MockFile";
import type { MockStorage } from "src/mock/types/MockStorage";
import type { MockStorageControl } from "src/mock/types/MockStorageControl";
import type { AdapterCommit } from "src/types/AdapterCommit";
import type { AttemptContext } from "src/types/AttemptContext";
import type { ReadContext } from "src/types/ReadContext";
import type { Source } from "src/types/Source";
import type { WriteRequest } from "src/types/WriteRequest";
import { PorterError } from "src/utils/PorterError";

const SUCCEED: MockAttempt = Object.freeze({ outcome: "succeed" });

// Progress arrives in this many steps, so a test sees more than a jump to done.
const PROGRESS_STEPS = 4;

const readSource = async (source: Source<"bytes" | "blob">) => {
  if (source.kind === "bytes") {
    return new Uint8Array(source.bytes);
  }

  return new Uint8Array(await source.blob.arrayBuffer());
};

/**
 * An in-memory storage for application tests, with every operation, that a
 * test can script to fail, hold or succeed attempt by attempt.
 *
 * @example
 * ```ts
 * const { storage, control } = createMockStorage();
 * const porter = new Porter({ storages: { uploads: storage } });
 *
 * control.script({ outcome: "fail", code: "NETWORK" });
 * ```
 */
export const createMockStorage = (): {
  storage: MockStorage;
  control: MockStorageControl;
} => {
  const files = new Map<string, MockFile>();
  const plans: MockAttempt[] = [];
  const held: HeldAttempt[] = [];
  const calls: string[] = [];
  let sessions = 0;

  const hold = (
    { key, attempt }: { key: string; attempt: number },
    context: AttemptContext,
    ignoreAbort: boolean,
  ) =>
    new Promise<void>((resolve, reject) => {
      const handleAbort = () => {
        settle();
        reject(new PorterError({ code: "CANCELLED" }));
      };

      // Leaves the held list and stops listening, however the hold ends.
      const settle = () => {
        const index = held.indexOf(entry);

        if (index !== -1) {
          held.splice(index, 1);
        }

        context.signal.removeEventListener("abort", handleAbort);
      };

      const entry: HeldAttempt = Object.freeze({
        key,
        attempt,
        release: () => {
          settle();
          resolve();
        },
        fail: (
          code: PorterError["code"],
          effect: "none" | "unknown" = "none",
        ) => {
          settle();
          context.effect(effect);
          reject(new PorterError({ code }));
        },
      });

      held.push(entry);

      if (!ignoreAbort) {
        context.signal.addEventListener("abort", handleAbort, { once: true });
      }
    });

  const store = async (
    { key, mode, source, metadata }: WriteRequest<"bytes" | "blob">,
    context: AttemptContext,
  ): Promise<AdapterCommit> => {
    const bytes = await readSource(source);

    if (mode === "create" && files.has(key)) {
      throw new PorterError({ code: "ALREADY_EXISTS" });
    }

    context.stage("transferring");
    context.effect("unknown");

    for (let step = 1; step <= PROGRESS_STEPS; step += 1) {
      context.progress(
        Math.round((bytes.length * step) / PROGRESS_STEPS),
        bytes.length,
      );
    }

    if (context.signal.aborted) {
      throw new PorterError({ code: "CANCELLED" });
    }

    const stored = Object.freeze({
      size: bytes.length,
      contentType: metadata.contentType,
      modified: Object.freeze({ at: context.clock.now() }),
      custom: metadata.custom,
    });

    files.set(key, Object.freeze({ bytes, metadata: stored }));

    return { metadata: stored };
  };

  const storage: MockStorage = {
    name: "mock",
    native: null,
    operations: {
      write: {
        sources: ["bytes", "blob"],
        modes: ["create", "upsert"],
        createSession: (request: WriteRequest<"bytes" | "blob">) => {
          let attempt = 0;

          sessions += 1;

          return Object.freeze({
            run: async (context: AttemptContext) => {
              attempt += 1;
              calls.push(`write:${request.key}`);

              const plan = plans.shift() ?? SUCCEED;

              if (plan.outcome === "fail") {
                context.effect(plan.effect ?? "none");

                throw new PorterError({
                  code: plan.code,
                  retryAfter: plan.retryAfter,
                });
              }

              if (plan.outcome === "hold") {
                await hold(
                  { key: request.key, attempt },
                  context,
                  plan.ignoreAbort ?? false,
                );
              }

              return store(request, context);
            },
            dispose: () => {
              sessions -= 1;
            },
          });
        },
      },
      stat: async (key: string) => {
        calls.push(`stat:${key}`);

        return files.get(key)?.metadata ?? null;
      },
      read: async (key: string, { size }: ReadContext) => {
        calls.push(`read:${key}`);

        const file = files.get(key);

        if (file === undefined) {
          return null;
        }

        if (file.bytes.length > size.maximum) {
          throw new PorterError({ code: "SIZE_LIMIT" });
        }

        return new Uint8Array(file.bytes);
      },
      remove: async (key: string) => {
        calls.push(`remove:${key}`);

        if (!files.delete(key)) {
          return "missing";
        }

        return "removed";
      },
      access: async (key: string) => {
        calls.push(`access:${key}`);

        if (!files.has(key)) {
          return null;
        }

        return { uri: `mock://${key}`, expires: null };
      },
    },
  };

  const control: MockStorageControl = Object.freeze({
    script: (...attempts: MockAttempt[]) => {
      plans.push(...attempts);
    },
    held: () => [...held],
    file: (key: string) => files.get(key) ?? null,
    seed: (
      key: string,
      bytes: Uint8Array,
      contentType = "application/octet-stream",
    ) => {
      files.set(
        key,
        Object.freeze({
          bytes: new Uint8Array(bytes),
          metadata: Object.freeze({
            size: bytes.length,
            contentType,
            modified: null,
            custom: Object.freeze({}),
          }),
        }),
      );
    },
    calls: () => [...calls],
    sessions: () => sessions,
  });

  return { storage: Object.freeze(storage), control };
};
