import type {
  SourceKind,
  StorageAdapter,
  WriteMode,
  WriteOperation,
} from "@priemskiyyy/porter";

/**
 * An S3 bucket behind your backend: a write over the transport's source kinds
 * and your backend's modes. Add the operations your backend answers, such as
 * a `HeadObject` or a presigned `GetObject`, by spreading them into
 * `operations`.
 *
 * @example
 * ```ts
 * const base = s3({ transport, modes: ["create"], sign });
 * const photos = {
 *   ...base,
 *   operations: { ...base.operations, stat: (key: string, { signal }: OperationContext) => api.files.head(key, { signal }) },
 * };
 * ```
 */
export type S3Storage<
  TSource extends SourceKind,
  TMode extends WriteMode,
> = StorageAdapter<null, { write: WriteOperation<TSource, TMode> }>;
