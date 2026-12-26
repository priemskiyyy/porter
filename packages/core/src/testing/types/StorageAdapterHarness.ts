import type { StorageFaults } from "src/testing/types/StorageFaults";
import type { Source } from "src/types/Source";
import type { StorageAdapter } from "src/types/StorageAdapter";
import type { StorageOperations } from "src/types/StorageOperations";

/**
 * How the conformance suite reaches one adapter: a fresh instance over an
 * empty, isolated provider each time, the bytes as a source that adapter
 * accepts, and a count of provider calls to prove construction is cold.
 *
 * @example
 * ```ts
 * const harness: StorageAdapterHarness = {
 *   name: "memory",
 *   create: () => memory(),
 *   source: (bytes, hints) => source.bytes(bytes, hints),
 *   calls: () => 0,
 * };
 * ```
 */
export type StorageAdapterHarness = {
  name: string;
  create: () => StorageAdapter<object | null, StorageOperations>;
  source: (
    bytes: Uint8Array,
    hints: { name: string; contentType: string },
  ) => Source;
  /** Provider calls made so far by the adapter `create` returned last. */
  calls: () => number;
  /** Failures the provider behind the adapter `create` returned last can be made to suffer. */
  faults?: StorageFaults | undefined;
};
