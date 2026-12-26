import type { StorageAdapter } from "src/types/StorageAdapter";
import type { StorageOperations } from "src/types/StorageOperations";

/**
 * The named storages one Porter owns. Each name becomes a valid argument of
 * `porter.storage()`.
 *
 * @example
 * ```ts
 * const storages = { photos: memory(), drafts: memory() } satisfies Storages;
 * ```
 */
export type Storages = Record<
  string,
  StorageAdapter<object | null, StorageOperations>
>;
