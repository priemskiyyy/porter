import type { PorterDiagnosticEvent } from "src/types/PorterDiagnosticEvent";

/** A diagnostic event before the diagnostics owner stamps its time. */
export type DiagnosticEventInput = PorterDiagnosticEvent extends infer TEvent
  ? TEvent extends PorterDiagnosticEvent
    ? Omit<TEvent, "timestamp">
    : never
  : never;
