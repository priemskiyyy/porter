import type { SourceKind } from "src/types/SourceKind";
import type { WriteOperation } from "src/types/WriteOperation";

/** The modes a storage's write enforces, or `never` without a write. */
export type ModeOf<TOperations> = TOperations extends {
  write: WriteOperation<SourceKind, infer TMode>;
}
  ? TMode
  : never;
