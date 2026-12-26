import type { RecordedEventKind } from "src/types/internal/RecordedEventKind";

const LABELS = Object.freeze({
  ERROR: "Errors",
  TRANSFER: "Transfers",
  ATTEMPT: "Attempts",
  PORTER: "Porter",
} satisfies Record<RecordedEventKind, string>);

export const formatEventKind = (kind: RecordedEventKind) => LABELS[kind];
