import type { StorageOperations } from "src/types/StorageOperations";

/**
 * A cold description of one provider. Creating one performs no I/O, and Porter
 * never initializes, configures or closes `native`: it is the SDK or client
 * the application passed in, handed back for its own use.
 *
 * @example
 * ```ts
 * const notes: StorageAdapter<null, { stat: NonNullable<StorageOperations["stat"]> }> = {
 *   name: "notes-api",
 *   native: null,
 *   operations: { stat: (key, { signal }) => api.notes.head(key, { signal }) },
 * };
 * ```
 */
export type StorageAdapter<
  TNative extends object | null,
  TOperations extends StorageOperations,
> = {
  /** For diagnostics only. Porter never branches on it. */
  name: string;
  native: TNative;
  operations: TOperations;
};
