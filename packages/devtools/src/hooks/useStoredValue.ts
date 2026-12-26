import { createSignal, onCleanup } from "solid-js";
import type { Accessor } from "solid-js";

import type { StoredValue } from "src/types/internal/StoredValue";

// Blocked or corrupt storage reads as `fallback` and a refused write still updates the signal, so the panel always renders.
export const useStoredValue = <TValue>(
  key: string,
  parse: (raw: StoredValue) => TValue,
  fallback: TValue,
): [Accessor<TValue>, (next: TValue) => void] => {
  const read = (): TValue => {
    try {
      const raw = localStorage.getItem(key);

      if (raw === null) {
        return fallback;
      }

      return parse(JSON.parse(raw));
    } catch {
      return fallback;
    }
  };

  const [value, setValue] = createSignal(read());

  const handleStorage = (event: StorageEvent) => {
    if (event.key !== key) {
      return;
    }

    setValue(() => read());
  };

  window.addEventListener("storage", handleStorage);
  onCleanup(() => window.removeEventListener("storage", handleStorage));

  const update = (next: TValue) => {
    setValue(() => next);

    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      return;
    }
  };

  return [value, update];
};
