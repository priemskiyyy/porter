import { formatEventTime } from "src/formatting/formatEventTime";
import type { EventFilters } from "src/types/internal/EventFilters";
import type { RecordedEvent } from "src/types/internal/RecordedEvent";

export const filterEvents = (
  events: RecordedEvent[],
  filters: EventFilters,
) => {
  const query = filters.query.trim().toLowerCase();

  return events.filter((event) => {
    if (filters.kind !== null && event.kind !== filters.kind) {
      return false;
    }

    // Events that belong to no storage stay visible: a disposed Porter is usually why a storage went quiet.
    const isOtherStorage =
      filters.storage !== null &&
      event.storage !== null &&
      event.storage !== filters.storage;

    if (isOtherStorage) {
      return false;
    }

    if (query === "") {
      return true;
    }

    return `${formatEventTime(event.timestamp)} ${event.type} ${event.storage ?? ""} ${event.transfer ?? ""} ${event.summary} ${event.details}`
      .toLowerCase()
      .includes(query);
  });
};
