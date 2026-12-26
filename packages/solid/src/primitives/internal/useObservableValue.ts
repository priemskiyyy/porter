import type { ObservableValue } from "@priemskiyyy/porter";
import {
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  onMount,
} from "solid-js";
import type { Accessor } from "solid-js";

// The value is read in a memo that tracks the observable itself, so a new
// handle and its state arrive in the same pass. The subscription says when to
// read again, and it reads once as it starts, because an effect that ran
// earlier in the same flush may have changed the observable already. Nothing
// subscribes before mount, so a server render and the hydrating pass read
// `initial`.
export const useObservableValue = <TValue>(
  observable: Accessor<ObservableValue<TValue>>,
  initial: TValue,
): Accessor<TValue> => {
  const [mounted, setMounted] = createSignal(false);
  const [version, setVersion] = createSignal(0);

  onMount(() => setMounted(true));

  createEffect(() => {
    if (!mounted()) {
      return;
    }

    const stop = observable().subscribe(() => setVersion((count) => count + 1));

    setVersion((count) => count + 1);
    onCleanup(stop);
  });

  return createMemo(() => {
    version();

    if (!mounted()) {
      return initial;
    }

    return observable().get();
  });
};
