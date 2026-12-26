import type { StorageOperations } from "src/types/StorageOperations";
import type { Runtime } from "src/utils/internal/runtime/Runtime";

/** One named storage of one Porter, as its scopes and files reach it. */
export type StorageBinding<TOperations extends StorageOperations> = {
  runtime: Runtime;
  storage: { name: string };
  operations: TOperations;
};
