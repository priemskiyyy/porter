import type { RecordedEventKind } from "src/types/internal/RecordedEventKind";

export type EventFilters = {
  storage: string | null;
  query: string;
  kind: RecordedEventKind | null;
};
