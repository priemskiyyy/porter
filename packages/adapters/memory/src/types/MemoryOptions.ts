/**
 * How much one memory storage holds. A write that would pass either bound
 * fails with `QUOTA_EXCEEDED` and changes nothing.
 *
 * @example
 * ```ts
 * const drafts = memory({ quota: { bytes: 1_048_576, files: 100 } });
 * ```
 */
export type MemoryOptions = {
  quota?:
    | {
        /** 64 MiB by default; a finite number of zero or more. */
        bytes?: number | undefined;
        /** 1,000 by default; a finite number of zero or more. */
        files?: number | undefined;
      }
    | undefined;
};
