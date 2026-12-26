import type { PorterErrorCode } from "src/types/PorterErrorCode";
import type { TransferBase } from "src/types/TransferBase";
import type { TransferState } from "src/types/TransferState";

/**
 * A transfer as diagnostics see it: its identity, status and numbers, and no
 * key, name, URL or byte.
 *
 * @example
 * ```ts
 * const failed = porter.diagnostics.get().transfers.filter((summary) => summary.status === "failed");
 * ```
 */
export type TransferSummary = TransferBase & {
  id: string;
  storage: { name: string };
  status: TransferState["status"];
  error: { code: PorterErrorCode } | null;
};
