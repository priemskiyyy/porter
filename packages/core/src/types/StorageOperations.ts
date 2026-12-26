import type { AdapterAccess } from "src/types/AdapterAccess";
import type { FileMetadata } from "src/types/FileMetadata";
import type { OperationContext } from "src/types/OperationContext";
import type { ReadContext } from "src/types/ReadContext";
import type { SourceKind } from "src/types/SourceKind";
import type { WriteMode } from "src/types/WriteMode";
import type { WriteOperation } from "src/types/WriteOperation";

/**
 * What an adapter can do. Each operation is optional: leave it out, never set
 * it to `undefined`, and a file reference has exactly the methods its
 * storage's adapter provides. `null` answers an absent file; any other
 * failure throws a `PorterError`.
 *
 * @example
 * ```ts
 * const operations = {
 *   write,
 *   stat: (key: string, { signal }: OperationContext) => api.files.head(key, { signal }),
 * } satisfies StorageOperations;
 * ```
 */
export type StorageOperations = {
  write?: WriteOperation<SourceKind, WriteMode>;
  stat?: (
    key: string,
    context: OperationContext,
  ) => Promise<FileMetadata | null>;
  read?: (key: string, context: ReadContext) => Promise<Uint8Array | null>;
  remove?: (
    key: string,
    context: OperationContext,
  ) => Promise<"removed" | "missing">;
  access?: (
    key: string,
    context: OperationContext,
  ) => Promise<AdapterAccess | null>;
};
