import type { ObservableValue } from "@priemskiyyy/porter";

// A tiny observable for the simulated world, shaped like Porter's own.
export const createValueStore = <TValue>(initial: TValue) => {
  let current = initial;
  const listeners = new Set<() => void>();

  const store: ObservableValue<TValue> & { set: (next: TValue) => void } = {
    get: () => current,
    subscribe: (listener) => {
      const subscription = () => listener();

      listeners.add(subscription);

      return () => {
        listeners.delete(subscription);
      };
    },
    set: (next) => {
      current = next;

      for (const listener of [...listeners]) {
        listener();
      }
    },
  };

  return store;
};
