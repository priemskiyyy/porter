import type { AccessResult } from "src/types/AccessResult";
import type { OperationOptions } from "src/types/OperationOptions";
import type { ReadOptions } from "src/types/ReadOptions";
import type { ReadResult } from "src/types/ReadResult";
import type { RemoveResult } from "src/types/RemoveResult";
import type { Source } from "src/types/Source";
import type { SourceKind } from "src/types/SourceKind";
import type { StatResult } from "src/types/StatResult";
import type { Transfer } from "src/types/Transfer";
import type { WriteMode } from "src/types/WriteMode";
import type { WriteOptions } from "src/types/WriteOptions";

/** Every method a file can have; a reference shows those its adapter provides. */
export type FileMethods<TSource extends SourceKind, TMode extends WriteMode> = {
  write: (source: Source<TSource>, options: WriteOptions<TMode>) => Transfer;
  stat: (options?: OperationOptions) => Promise<StatResult>;
  bytes: (options: ReadOptions) => Promise<ReadResult<Uint8Array>>;
  text: (options: ReadOptions) => Promise<ReadResult<string>>;
  remove: (options?: OperationOptions) => Promise<RemoveResult>;
  access: (options?: OperationOptions) => Promise<AccessResult>;
};
