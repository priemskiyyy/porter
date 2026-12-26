import type { ObservableValue } from "src/types/ObservableValue";
import type { PorterDiagnosticEvent } from "src/types/PorterDiagnosticEvent";
import type { PorterSnapshot } from "src/types/PorterSnapshot";

/**
 * A passive view for logs and devtools: the current snapshot as an
 * observable, and a stream of events that never replays. Observing either
 * starts nothing, and events are only built while someone listens.
 *
 * @example
 * ```ts
 * const stop = porter.diagnostics.events.subscribe((event) => console.debug(event.type));
 * ```
 */
export type PorterDiagnostics = ObservableValue<PorterSnapshot> & {
  events: {
    subscribe: (listener: (event: PorterDiagnosticEvent) => void) => () => void;
  };
};
