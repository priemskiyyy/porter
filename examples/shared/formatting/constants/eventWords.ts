import type { PorterDiagnosticEvent } from "@priemskiyyy/porter";

/** Every diagnostic event, as a short headline. */
export const EVENT_WORDS: Record<PorterDiagnosticEvent["type"], string> =
  Object.freeze({
    "transfer-queued": "Queued",
    "attempt-started": "Attempt started",
    "stage-entered": "Stage entered",
    "attempt-failed": "Attempt failed",
    "retry-scheduled": "Retry scheduled",
    "transfer-succeeded": "Succeeded",
    "transfer-failed": "Failed",
    "transfer-cancelled": "Cancelled",
    "cleanup-failed": "Cleanup failed",
    "operation-failed": "Read failed",
    "porter-disposed": "Porter disposed",
  });
