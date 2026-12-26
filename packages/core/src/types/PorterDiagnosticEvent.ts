import type { DestinationEffect } from "src/types/DestinationEffect";
import type { PorterErrorCode } from "src/types/PorterErrorCode";
import type { TransferStage } from "src/types/TransferStage";
import type { WriteResult } from "src/types/WriteResult";

type TransferEvent = {
  storage: { name: string };
  transfer: { id: string; attempt: number };
};

/**
 * One frozen record of something Porter did. It names storages and transfers,
 * and never carries a key, a URL, a header, a provider message or a byte.
 *
 * @example
 * ```ts
 * porter.diagnostics.events.subscribe((event) => {
 *   if (event.type === "attempt-failed") {
 *     console.debug(event.transfer.id, event.error.code, event.effect);
 *   }
 * });
 * ```
 */
export type PorterDiagnosticEvent = {
  /** Epoch milliseconds on the Porter clock. */
  timestamp: number;
} & (
  | (TransferEvent & { type: "transfer-queued" })
  | (TransferEvent & { type: "attempt-started" })
  | (TransferEvent & { type: "stage-entered"; stage: TransferStage })
  | (TransferEvent & {
      type: "attempt-failed";
      error: { code: PorterErrorCode };
      effect: DestinationEffect;
    })
  | (TransferEvent & { type: "retry-scheduled"; delay: number })
  | (TransferEvent & {
      type: "transfer-succeeded";
      completion: WriteResult["completion"];
    })
  | (TransferEvent & {
      type: "transfer-failed";
      error: { code: PorterErrorCode };
      effect: DestinationEffect;
    })
  | (TransferEvent & { type: "transfer-cancelled"; effect: DestinationEffect })
  | (TransferEvent & { type: "cleanup-failed" })
  | {
      type: "operation-failed";
      storage: { name: string };
      operation: "stat" | "read" | "remove" | "access";
      error: { code: PorterErrorCode };
    }
  | { type: "porter-disposed" }
);
