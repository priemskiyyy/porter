import type { PorterError } from "src/utils/PorterError";

/** What one adapter call ended with, before a file method maps it. */
export type OperationAnswer<TValue> =
  { status: "done"; value: TValue } | { status: "failed"; error: PorterError };
