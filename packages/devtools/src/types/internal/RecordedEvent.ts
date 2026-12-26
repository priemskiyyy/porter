import type { PorterDiagnosticEvent } from "@priemskiyyy/porter";

import type { RecordedEventKind } from "src/types/internal/RecordedEventKind";

export type RecordedEvent = {
  id: number;
  kind: RecordedEventKind;
  type: PorterDiagnosticEvent["type"];
  timestamp: number;
  storage: string | null;
  transfer: string | null;
  summary: string;
  /** The whole event as JSON, for the expanded row and the clipboard. */
  details: string;
};
