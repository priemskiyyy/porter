import type { StorageAdapter } from "src/types/StorageAdapter";
import type { StorageOperations } from "src/types/StorageOperations";
import type { StorageSummary } from "src/types/StorageSummary";
import { freezeList } from "src/utils/common/freezeList";
import { OPERATION_NAMES } from "src/utils/constants/operations";

export const getStorageSummary = (
  name: string,
  {
    name: adapter,
    operations,
  }: StorageAdapter<object | null, StorageOperations>,
): StorageSummary => {
  const { write } = operations;

  return Object.freeze({
    name,
    adapter,
    operations: freezeList(
      OPERATION_NAMES.filter(
        (operation) => operations[operation] !== undefined,
      ),
    ),
    write:
      write === undefined
        ? null
        : Object.freeze({
            sources: freezeList([...write.sources]),
            modes: freezeList([...write.modes]),
          }),
  });
};
