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
  // How many things are being told right now, one inside of the other.
  #telling = 0;
  #last: (() => DiagnosticEventInput) | null = null;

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

    this.tell(() => {
      for (const listener of [...this.#listeners]) {
        if (this.#listeners.has(listener)) {
          isolate(() => listener(event));
        }
      }
    });
  };

  // A listener may dispose the Porter before the rest of what it hears was told, and the last event waits for that.
  tell = (run: () => void) => {
    this.#telling += 1;

    try {
      run();
    } finally {
      this.#telling -= 1;
      this.#emitLast();
    }
  };

  emitLast = (build: () => DiagnosticEventInput) => {
    this.#last = build;
    this.#emitLast();
  };

  #emitLast = () => {
    const last = this.#last;

    if (last === null || this.#telling > 0) {
      return;
    }

    this.#last = null;
    this.emit(last);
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
