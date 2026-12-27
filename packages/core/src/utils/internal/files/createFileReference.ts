import type { FileReference } from "src/types/FileReference";
import type { FileMethods } from "src/types/internal/FileMethods";
import type { ModeOf } from "src/types/internal/ModeOf";
import type { SourceOf } from "src/types/internal/SourceOf";
import type { StorageBinding } from "src/types/internal/StorageBinding";
import type { StorageOperations } from "src/types/StorageOperations";
import { createFile } from "src/utils/internal/files/createFile";

// The full file narrowed to its adapter: a write that accepts every kind and
// mode is a write that accepts this adapter's, so no assertion is needed.
export const createFileReference = <TOperations extends StorageOperations>(
  binding: StorageBinding<TOperations>,
  key: string,
): FileReference<TOperations> => {
  const file: { key: string; storage: { name: string } } & FileMethods<
    SourceOf<TOperations>,
    ModeOf<TOperations>
  > = createFile(binding, key);

  return file;
};
