import type { DiagnosticEventInput } from "src/types/internal/DiagnosticEventInput";
import type { PorterClock } from "src/types/PorterClock";
import type { PorterDiagnosticEvent } from "src/types/PorterDiagnosticEvent";
import type { PorterDiagnostics } from "src/types/PorterDiagnostics";
import type { PorterSnapshot } from "src/types/PorterSnapshot";
import { isolate } from "src/utils/common/isolate";

// The snapshot is built on read and dropped on change; an event is built only
// while someone listens. Observing either never creates work elsewhere.
export class Diagnostics {
  #clock: PorterClock;
  #getSnapshot: () => PorterSnapshot;
  #snapshot: PorterSnapshot | null = null;
  #subscribers = new Set<() => void>();
  #listeners = new Set<(event: PorterDiagnosticEvent) => void>();

  constructor({
    clock,
    getSnapshot,
  }: {
    clock: PorterClock;
    getSnapshot: () => PorterSnapshot;
  }) {
    this.#clock = clock;
    this.#getSnapshot = getSnapshot;
  }

  invalidate = () => {
    this.#snapshot = null;

    for (const subscriber of [...this.#subscribers]) {
      if (this.#subscribers.has(subscriber)) {
        isolate(subscriber);
      }
    }
  };

  emit = (build: () => DiagnosticEventInput) => {
    if (this.#listeners.size === 0) {
      return;
    }

    const event: PorterDiagnosticEvent = Object.freeze({
      timestamp: this.#clock.now(),
      ...build(),
    });

    for (const listener of [...this.#listeners]) {
      if (this.#listeners.has(listener)) {
        isolate(() => listener(event));
      }
    }
  };

  #get = () => {
    if (this.#snapshot === null) {
      this.#snapshot = this.#getSnapshot();
    }

    return this.#snapshot;
  };

  #subscribe = (subscriber: () => void) => {
    const subscription = () => subscriber();

    this.#subscribers.add(subscription);

    return () => {
      this.#subscribers.delete(subscription);
    };
  };

  #subscribeEvents = (listener: (event: PorterDiagnosticEvent) => void) => {
    const subscription = (event: PorterDiagnosticEvent) => listener(event);

    this.#listeners.add(subscription);

    return () => {
      this.#listeners.delete(subscription);
    };
  };

  view: PorterDiagnostics = Object.freeze({
    get: this.#get,
    subscribe: this.#subscribe,
    events: Object.freeze({ subscribe: this.#subscribeEvents }),
  });
}
