import type { PorterDiagnosticEvent } from "@priemskiyyy/porter";

/** One diagnostic event as the timeline keeps it, numbered in arrival order. */
export type TimelineEntry = { id: number; event: PorterDiagnosticEvent };
