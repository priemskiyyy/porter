import type { FileOperations } from "src/types/internal/FileOperations";
import type { SourceKind } from "src/types/SourceKind";
import type { StorageOperations } from "src/types/StorageOperations";
import type { WriteMode } from "src/types/WriteMode";
import type { WriteOperation } from "src/types/WriteOperation";
import { freezeList } from "src/utils/common/freezeList";
import { PorterError } from "src/utils/PorterError";

const rejectUnsupported = () =>
  Promise.reject(new PorterError({ code: "UNSUPPORTED" }));

const UNSUPPORTED_WRITE: WriteOperation<SourceKind, WriteMode> = {
  sources: ["bytes", "blob", "uri"],
  modes: ["create", "upsert"],
  createSession: () => {
    throw new PorterError({ code: "UNSUPPORTED" });
  },
};

/**
 * What a file method does when its adapter lacks the operation. The types
 * hide such a method; this answers a caller the types could not stop.
 */
export const UNSUPPORTED_OPERATIONS: FileOperations = Object.freeze({
  write: Object.freeze(UNSUPPORTED_WRITE),
  stat: rejectUnsupported,
  read: rejectUnsupported,
  remove: rejectUnsupported,
  access: rejectUnsupported,
});

/** Every operation an adapter may provide, in the order diagnostics list them. */
export const OPERATION_NAMES: Array<keyof StorageOperations> = freezeList([
  "write",
  "stat",
  "read",
  "remove",
  "access",
]);
