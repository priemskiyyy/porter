import type { PorterDiagnosticEvent } from "@priemskiyyy/porter";

import type { RecordedEventKind } from "src/types/internal/RecordedEventKind";

/** The kind each diagnostic event is filed under: every failure is an error. */
export const EVENT_KINDS = Object.freeze({
  "transfer-queued": "TRANSFER",
  "attempt-started": "ATTEMPT",
  "stage-entered": "ATTEMPT",
  "attempt-failed": "ERROR",
  "retry-scheduled": "ATTEMPT",
  "transfer-succeeded": "TRANSFER",
  "transfer-failed": "ERROR",
  "transfer-cancelled": "TRANSFER",
  "cleanup-failed": "ERROR",
  "operation-failed": "ERROR",
  "porter-disposed": "PORTER",
} satisfies Record<PorterDiagnosticEvent["type"], RecordedEventKind>);
