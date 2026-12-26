import type { ObservableValue } from "@priemskiyyy/porter";
import { createSignal, onCleanup, onMount } from "solid-js";
import type { Accessor } from "solid-js";

/** Solid's counterpart of React's `useSyncExternalStore`, for the simulated server's shared files: it follows the store from mount, so a server render subscribes to nothing. */
export const useExternalStore = <TValue>(
  store: ObservableValue<TValue>,
): Accessor<TValue> => {
  const [value, setValue] = createSignal(store.get());

  onMount(() => {
    setValue(() => store.get());
    onCleanup(store.subscribe(() => setValue(() => store.get())));
  });

  return value;
};
