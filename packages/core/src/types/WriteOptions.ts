import type { OperationOptions } from "src/types/OperationOptions";
import type { WriteMode } from "src/types/WriteMode";

/**
 * How one write runs. `mode` is required: whether an existing file may be
 * replaced is never an invisible default. Validation runs before any byte
 * leaves.
 *
 * @example
 * ```ts
 * const options: WriteOptions = {
 *   mode: "create",
 *   metadata: { contentType: "image/jpeg", custom: { album: "summer" } },
 *   validation: { size: { maximum: 20_000_000 }, contentTypes: ["image/*"] },
 * };
 * ```
 */
export type WriteOptions<TMode extends WriteMode = WriteMode> =
  OperationOptions & {
    mode: TMode;
    metadata?:
      | {
          /** Overrides the source's own content type. */
          contentType?: string | undefined;
          custom?: Record<string, string> | undefined;
        }
      | undefined;
    validation?:
      | {
          size?: { maximum: number } | undefined;
          /** Exact types or `type/*` families, matched against the effective content type. */
          contentTypes?: string[] | undefined;
        }
      | undefined;
  };
