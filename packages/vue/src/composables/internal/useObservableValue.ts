import type { ObservableValue } from "@priemskiyyy/porter";
import { computed, onMounted, onWatcherCleanup, shallowRef, watch } from "vue";
import type { ComputedRef, ShallowRef } from "vue";

// Observing starts on mount, so a server render reads `initial` and
// subscribes to nothing, and hydration sees the same markup.
export const useObservableValue = <TValue>(
  observable: () => ObservableValue<TValue>,
  initial: TValue,
): ComputedRef<TValue> => {
  // Annotated, because `shallowRef` answers a generic with a conditional type.
  const snapshot: ShallowRef<TValue> = shallowRef(initial);

  onMounted(() => {
    watch(
      observable,
      (current) => {
        snapshot.value = current.get();
        onWatcherCleanup(
          current.subscribe(() => {
            snapshot.value = current.get();
          }),
        );
        // Showing the value may have changed it, before anybody listened.
        snapshot.value = current.get();
      },
      { immediate: true, flush: "sync" },
    );
  });

  // Read-only, and the value keeps its identity instead of being proxied.
  return computed(() => snapshot.value);
};
