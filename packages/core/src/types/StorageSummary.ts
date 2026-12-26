import type { SourceKind } from "src/types/SourceKind";
import type { WriteMode } from "src/types/WriteMode";

/**
 * A configured storage as diagnostics see it: its adapter and what that
 * adapter can do.
 *
 * @example
 * ```ts
 * const uploadOnly = porter.diagnostics.get().storages.filter((storage) => !storage.operations.includes("read"));
 * ```
 */
export type StorageSummary = {
  name: string;
  adapter: string;
  operations: Array<"write" | "stat" | "read" | "remove" | "access">;
  write: { sources: SourceKind[]; modes: WriteMode[] } | null;
};
