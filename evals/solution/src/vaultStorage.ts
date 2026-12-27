import { PorterError } from "@priemskiyyy/porter";
import type {
  PorterErrorCode,
  StorageAdapter,
  WriteOperation,
} from "@priemskiyyy/porter";
import { VaultError } from "src/vault";
import type { Vault } from "src/vault";

export type VaultStorageOptions = {
  confirm?: (key: string, options: { signal: AbortSignal }) => Promise<void>;
};

const CODES: Partial<Record<number, PorterErrorCode>> = {
  0: "NETWORK",
  401: "UNAUTHORIZED",
  403: "UNAUTHORIZED",
  409: "ALREADY_EXISTS",
  413: "SIZE_LIMIT",
  429: "RATE_LIMITED",
};

const getError = (error: VaultError) =>
  new PorterError({
    code:
      CODES[error.status] ?? (error.status >= 500 ? "UNAVAILABLE" : "PROVIDER"),
    cause: error,
    retryAfter:
      error.waitSeconds === null ? undefined : error.waitSeconds * 1_000,
  });

export const vaultStorage = (
  vault: Vault,
  { confirm }: VaultStorageOptions = {},
): StorageAdapter<
  Vault,
  { write: WriteOperation<"bytes", "create" | "upsert"> }
> => ({
  name: "vault",
  native: vault,
  operations: {
    write: {
      sources: ["bytes"],
      modes: ["create", "upsert"],
      createSession: ({ key, mode, source, metadata }) => ({
        run: async ({ signal, stage, progress, effect }) => {
          stage("transferring");

          if (signal.aborted) {
            throw new PorterError({ code: "CANCELLED" });
          }

          effect("unknown");

          let answer: Awaited<ReturnType<Vault["put"]>>;

          try {
            answer = await vault.put(key, source.bytes, {
              overwrite: mode === "upsert",
              type: metadata.contentType,
              signal,
              onSent: (bytes) => progress(bytes, source.size),
            });
          } catch (error) {
            if (!(error instanceof VaultError)) {
              throw new PorterError({
                code: signal.aborted ? "CANCELLED" : "NETWORK",
                cause: error instanceof Error ? error : undefined,
              });
            }

            if (error.status >= 400 && error.status < 500) {
              effect("none");
            }

            throw getError(error);
          }

          if (answer.kept !== source.size) {
            throw new PorterError({
              code: "QUOTA_EXCEEDED",
              message: `The vault kept ${answer.kept} of ${source.size} bytes.`,
            });
          }

          const stored = {
            size: source.size,
            contentType: metadata.contentType,
            modified: { at: Date.parse(answer.savedAt) },
            custom: {},
          };

          if (confirm === undefined) {
            return { metadata: stored };
          }

          return {
            metadata: stored,
            confirm: async (options) => {
              try {
                await confirm(key, options);
              } catch (error) {
                throw new PorterError({
                  code: "UNAVAILABLE",
                  cause: error instanceof Error ? error : undefined,
                });
              }

              return stored;
            },
          };
        },
      }),
    },
  },
});
