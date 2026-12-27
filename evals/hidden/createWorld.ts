import { Porter, source } from "@priemskiyyy/porter";
import type { WriteMode } from "@priemskiyyy/porter";
import { VaultError } from "src/vault";
import type { Vault } from "src/vault";
import { vaultStorage } from "src/vaultStorage";
import type { VaultStorageOptions } from "src/vaultStorage";

type Answer =
  | "keep"
  /** It keeps the file, and the answer is lost. */
  | "lose"
  /** It keeps this many bytes and says so. */
  | number
  | VaultError
  /** It answers when `release` is called. */
  | "hold";

/** A vault that does what its SDK says, and keeps what it was sent. */
export const createWorld = (
  answers: Answer[],
  options?: VaultStorageOptions,
) => {
  const files = new Map<string, Uint8Array>();
  const requests: string[] = [];

  const vault: Vault = {
    put: async (key, bytes, { overwrite, signal, onSent }) => {
      if (signal.aborted) {
        throw new DOMException("aborted", "AbortError");
      }

      const answer = answers[requests.length] ?? "keep";

      requests.push(key);
      onSent(bytes.length);
      await Promise.resolve();

      if (answer instanceof VaultError) {
        throw answer;
      }

      if (!overwrite && files.has(key)) {
        throw new VaultError(409);
      }

      if (answer === "hold") {
        return new Promise((_resolve, reject) => {
          signal.addEventListener("abort", () => {
            files.set(key, bytes);
            reject(new DOMException("aborted", "AbortError"));
          });
        });
      }

      const kept = typeof answer === "number" ? answer : bytes.length;

      files.set(key, bytes.slice(0, kept));

      if (answer === "lose") {
        throw new VaultError(0);
      }

      return { kept, savedAt: "2026-12-26T10:00:00.000Z" };
    },
  };

  const porter = new Porter({
    storages: { photos: vaultStorage(vault, options) },
    retry: { attempts: 3, delay: { base: 0, maximum: 5_000 } },
  });

  const write = (mode: WriteMode, signal?: AbortSignal) =>
    porter
      .storage("photos")
      .file("cat.jpg")
      .write(source.bytes(new Uint8Array(100)), { mode, signal });

  return { files, requests, porter, write };
};
