import type {
  SourceKind,
  StorageAdapter,
  WriteMode,
  WriteOperation,
} from "@priemskiyyy/porter";

/**
 * A storage behind your backend: a write over the transport's source kinds
 * and your backend's modes. Add the operations your backend answers by
 * spreading them into `operations`.
 *
 * @example
 * ```ts
 * const base = http({ transport, modes: ["create"], prepare });
 * const uploads = {
 *   ...base,
 *   operations: { ...base.operations, stat: (key: string, { signal }: OperationContext) => api.files.head(key, { signal }) },
 * };
 * ```
 */
export type HttpStorage<
  TSource extends SourceKind,
  TMode extends WriteMode,
> = StorageAdapter<null, { write: WriteOperation<TSource, TMode> }>;
