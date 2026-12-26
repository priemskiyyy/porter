import type { PorterDiagnosticEvent } from "@priemskiyyy/porter";

import { formatEventSummary } from "src/formatting/formatEventSummary";
import type { RecordedEvent } from "src/types/internal/RecordedEvent";
import type { RecordedEventKind } from "src/types/internal/RecordedEventKind";
import { EVENT_KINDS } from "src/utils/constants/events";

// A type from a newer Porter than this build is filed under the Porter itself.
const getEventKind = (type: string): RecordedEventKind => {
  const kinds: Record<string, RecordedEventKind | undefined> = EVENT_KINDS;

  return kinds[type] ?? "PORTER";
};

const getStorageName = (event: PorterDiagnosticEvent) => {
  if (!("storage" in event)) {
    return null;
  }

  return event.storage.name;
};

const getTransferId = (event: PorterDiagnosticEvent) => {
  if (!("transfer" in event)) {
    return null;
  }

  return event.transfer.id;
};

export const describeEvent = (
  event: PorterDiagnosticEvent,
): Omit<RecordedEvent, "id"> => ({
  kind: getEventKind(event.type),
  type: event.type,
  timestamp: event.timestamp,
  storage: getStorageName(event),
  transfer: getTransferId(event),
  summary: formatEventSummary(event),
  details: JSON.stringify(event, null, 2),
});
