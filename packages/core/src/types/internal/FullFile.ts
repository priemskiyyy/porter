import type { FileMethods } from "src/types/internal/FileMethods";
import type { SourceKind } from "src/types/SourceKind";
import type { WriteMode } from "src/types/WriteMode";

/** A file with every method, as Porter builds it before the types narrow it. */
export type FullFile = {
  key: string;
  storage: { name: string };
} & FileMethods<SourceKind, WriteMode>;
