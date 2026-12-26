import type {
  SourceKind,
  StorageAdapter,
  WriteMode,
  WriteOperation,
} from "@priemskiyyy/porter";

/**
 * A Cloud Storage bucket behind your backend: a write over the transport's
 * source kinds and your backend's modes. Add the operations your backend
 * answers, such as an `objects.get` behind `stat`, by spreading them into
 * `operations`.
 *
 * @example
 * ```ts
 * const base = gcs({ transport, modes: ["create"], open });
 * const videos = {
 *   ...base,
 *   operations: { ...base.operations, stat: (key: string, { signal }: OperationContext) => api.files.head(key, { signal }) },
 * };
 * ```
 */
export type GcsStorage<
  TSource extends SourceKind,
  TMode extends WriteMode,
> = StorageAdapter<null, { write: WriteOperation<TSource, TMode> }>;
