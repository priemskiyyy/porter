import type { WriteMode } from "src/types/WriteMode";
import type { WriteOperation } from "src/types/WriteOperation";

/** The source kinds a storage's write accepts, or `never` without a write. */
export type SourceOf<TOperations> = TOperations extends {
  write: WriteOperation<infer TSource, WriteMode>;
}
  ? TSource
  : never;
