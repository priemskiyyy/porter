import type { ObservableValue } from "@priemskiyyy/porter";
import { onMounted, onUnmounted, shallowRef } from "vue";
import type { ShallowRef } from "vue";

/** Vue's counterpart of React's `useSyncExternalStore`: a ref that follows the store from mount to unmount, so a server render subscribes to nothing. */
export const useExternalStore = <TValue>(store: ObservableValue<TValue>) => {
  // Annotated, because `shallowRef` answers a generic with a conditional type.
  const value: ShallowRef<TValue> = shallowRef(store.get());

  onMounted(() => {
    value.value = store.get();

    onUnmounted(
      store.subscribe(() => {
        value.value = store.get();
      }),
    );
  });

  return value;
};
