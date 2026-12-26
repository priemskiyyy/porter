import type { SourceKind } from "src/types/SourceKind";
import type { StorageOperations } from "src/types/StorageOperations";
import type { WriteMode } from "src/types/WriteMode";
import type { WriteOperation } from "src/types/WriteOperation";

// Every operation a file reaches at runtime, the write included, whose
// declared kinds and modes are checked once more for a caller the types missed.
export type FileOperations = Omit<Required<StorageOperations>, "write"> & {
  write: WriteOperation<SourceKind, WriteMode>;
};
