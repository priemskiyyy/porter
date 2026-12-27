import type { FileOperations } from "src/types/internal/FileOperations";
import type { FullFile } from "src/types/internal/FullFile";
import type { StorageBinding } from "src/types/internal/StorageBinding";
import type { ReadOptions } from "src/types/ReadOptions";
import type { ReadResult } from "src/types/ReadResult";
import type { StorageOperations } from "src/types/StorageOperations";
import { UNSUPPORTED_OPERATIONS } from "src/utils/constants/operations";
import { discardAccess } from "src/utils/internal/files/discardAccess";
import { getAccessResult } from "src/utils/internal/files/getAccessResult";
import { getOperationResult } from "src/utils/internal/files/getOperationResult";
import { getReadResult } from "src/utils/internal/files/getReadResult";
import { getRemoveResult } from "src/utils/internal/files/getRemoveResult";
import { getStatResult } from "src/utils/internal/files/getStatResult";
import { getTextResult } from "src/utils/internal/files/getTextResult";
import { getCount } from "src/utils/internal/options/getCount";

// Every method exists at runtime, and an operation the adapter lacks answers
// UNSUPPORTED; a file reference's type shows only the ones it provides.
export const createFile = (
  { runtime, storage, operations }: StorageBinding<StorageOperations>,
  key: string,
): FullFile => {
  const { write, stat, read, remove, access }: FileOperations = {
    ...UNSUPPORTED_OPERATIONS,
    ...operations,
  };

  // Converted inside of the guarded call, where a throw becomes the failed answer.
  const readAs = <TValue>(
    { size, ...options }: ReadOptions,
    convert: (result: ReadResult<Uint8Array>) => ReadResult<TValue>,
  ) => {
    const maximum = getCount(size.maximum, {
      name: "size.maximum",
      minimum: 1,
    });

    return runtime
      .operate(storage, "read", options, async (context) =>
        convert(
          getReadResult(
            await read(key, { ...context, size: { maximum } }),
            maximum,
          ),
        ),
      )
      .then(getOperationResult);
  };

  return Object.freeze({
    key,
    storage,
    write: (source, options) =>
      runtime.write(storage, write, key, source, options),
    stat: (options = {}) =>
      runtime
        .operate(storage, "stat", options, async (context) =>
          getStatResult(await stat(key, context)),
        )
        .then(getOperationResult),
    bytes: (options) => readAs(options, (result) => result),
    text: (options) => readAs(options, getTextResult),
    remove: (options = {}) =>
      runtime
        .operate(storage, "remove", options, async (context) =>
          getRemoveResult(await remove(key, context)),
        )
        .then(getOperationResult),
    access: (options = {}) =>
      runtime
        .operate(
          storage,
          "access",
          options,
          async (context) => getAccessResult(await access(key, context)),
          discardAccess,
        )
        .then(getOperationResult),
  });
};
