import type { PorterDiagnosticEvent } from "@priemskiyyy/porter";
import type { RecordedEvent } from "src/types/internal/RecordedEvent";
import {
  DEFAULT_MAX_EVENTS,
  MAX_EVENTS_LIMIT,
} from "src/utils/constants/limits";
import { describeEvent } from "src/utils/describeEvent";

// Clamp instead of throwing. A bad prop must not crash the host application.
const clampLimit = (limit: number) => {
  if (Number.isNaN(limit)) {
    return DEFAULT_MAX_EVENTS;
  }

  return Math.min(MAX_EVENTS_LIMIT, Math.max(1, Math.trunc(limit)));
};

export class EventLog {
  #events: RecordedEvent[] = [];
  #listeners = new Set<() => void>();
  #limit: number;
  #next = 0;
  #unseenErrors = 0;
  #scheduled = false;

  constructor(limit: number) {
    this.#limit = clampLimit(limit);
  }

  get = () => this.#events;

  // Counted apart from the events, which are trimmed, and outliving the panel, which may be mounted again.
  countUnseenErrors = () => this.#unseenErrors;

  // Everything up to the event with this id was on screen.
  look = (seen: number) => {
    this.#unseenErrors = this.#events.filter(
      ({ kind, id }) => kind === "ERROR" && id > seen,
    ).length;
  };

  setLimit = (limit: number) => {
    this.#limit = clampLimit(limit);

    if (this.#events.length <= this.#limit) {
      return;
    }

    this.#events = this.#events.slice(0, this.#limit);
    this.#notify();
  };

  subscribe = (listener: () => void) => {
    // Wrapped, so the same function subscribed twice is two subscriptions.
    const notify = () => listener();

    this.#listeners.add(notify);

    return () => {
      this.#listeners.delete(notify);
    };
  };

  add = (event: PorterDiagnosticEvent) => {
    this.#next += 1;

    const recorded = { id: this.#next, ...describeEvent(event) };

    if (recorded.kind === "ERROR") {
      this.#unseenErrors += 1;
    }

    this.#events = [recorded, ...this.#events].slice(0, this.#limit);
    this.#notify();
  };

  clear = () => {
    this.#events = [];
    this.#notify();
  };

  // A burst of events, such as a write's whole story, renders once.
  #notify = () => {
    if (this.#scheduled) {
      return;
    }

    this.#scheduled = true;
    queueMicrotask(() => {
      this.#scheduled = false;

      for (const listener of [...this.#listeners]) {
        if (!this.#listeners.has(listener)) {
          continue;
        }

        listener();
      }
    });
  };
}
