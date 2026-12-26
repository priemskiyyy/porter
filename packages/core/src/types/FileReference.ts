import type { FileMethods } from "src/types/internal/FileMethods";
import type { ModeOf } from "src/types/internal/ModeOf";
import type { SourceOf } from "src/types/internal/SourceOf";
import type { SourceKind } from "src/types/SourceKind";
import type { StorageOperations } from "src/types/StorageOperations";
import type { WriteMode } from "src/types/WriteMode";
import type { WriteOperation } from "src/types/WriteOperation";

// An operation counts only when the adapter's type declares it as required.
type MethodName<TOperations> =
  | (TOperations extends { write: WriteOperation<SourceKind, WriteMode> }
      ? "write"
      : never)
  | (TOperations extends { stat: NonNullable<StorageOperations["stat"]> }
      ? "stat"
      : never)
  | (TOperations extends { read: NonNullable<StorageOperations["read"]> }
      ? "bytes" | "text"
      : never)
  | (TOperations extends { remove: NonNullable<StorageOperations["remove"]> }
      ? "remove"
      : never)
  | (TOperations extends { access: NonNullable<StorageOperations["access"]> }
      ? "access"
      : never);

/**
 * An address in a storage, with exactly the methods its adapter provides: an
 * upload-only storage has no `bytes`, and a write takes only the source kinds
 * and modes the adapter enforces. Creating one performs no I/O, and the file
 * need not exist.
 *
 * @example
 * ```ts
 * const file = porter.storage("photos").scope("albums", "summer").file("cat.jpg");
 * const transfer = file.write(source.blob(picked), { mode: "create" });
 * ```
 */
export type FileReference<TOperations extends StorageOperations> = {
  /** The segments joined with `/`. */
  key: string;
  storage: { name: string };
} & Pick<
  FileMethods<SourceOf<TOperations>, ModeOf<TOperations>>,
  MethodName<TOperations>
>;
