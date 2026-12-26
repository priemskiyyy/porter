import type { ObservableValue } from "src/types/ObservableValue";
import { isolate } from "src/utils/common/isolate";

export class ValueStore<TValue> {
  #snapshot: { value: TValue };
  #listeners = new Set<() => void>();

  constructor(initial: TValue) {
    this.#snapshot = { value: initial };
  }

  get = () => this.#snapshot.value;

  set = (next: TValue) => {
    if (Object.is(next, this.#snapshot.value)) {
      return;
    }

    const snapshot = { value: next };

    this.#snapshot = snapshot;

    for (const listener of [...this.#listeners]) {
      // A listener that set a newer value started its own pass; this one is stale.
      if (snapshot !== this.#snapshot) {
        return;
      }

      if (this.#listeners.has(listener)) {
        isolate(listener);
      }
    }
  };

  subscribe = (listener: () => void) => {
    // Wrapped, so one listener subscribed twice gets two independent subscriptions.
    const subscription = () => listener();

    this.#listeners.add(subscription);

    return () => {
      this.#listeners.delete(subscription);
    };
  };

  // Frozen and without `set`, so a reader can never publish.
  observable: ObservableValue<TValue> = Object.freeze({
    get: this.get,
    subscribe: this.subscribe,
  });
}
