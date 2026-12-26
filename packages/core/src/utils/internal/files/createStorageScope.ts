import type { StorageBinding } from "src/types/internal/StorageBinding";
import type { StorageOperations } from "src/types/StorageOperations";
import type { StorageScope } from "src/types/StorageScope";
import { createFileReference } from "src/utils/internal/files/createFileReference";
import { getSegment } from "src/utils/internal/keys/getSegment";

export const createStorageScope = <TOperations extends StorageOperations>(
  binding: StorageBinding<TOperations>,
  prefix: string[],
): StorageScope<TOperations> =>
  Object.freeze({
    scope: (...segments: string[]) =>
      createStorageScope(binding, [...prefix, ...segments.map(getSegment)]),
    file: (name: string) =>
      createFileReference(binding, [...prefix, getSegment(name)].join("/")),
  });
