import type { ObservableValue } from "@priemskiyyy/porter";
import { createEffect, createSignal, onCleanup } from "solid-js";
import type { Accessor } from "solid-js";

// A new source is read at once and followed when the accessor changes. A burst
// of changes is read once, in a microtask, because each read builds the whole snapshot.
export const useObservableValue = <TValue>(
  source: Accessor<ObservableValue<TValue>>,
): Accessor<TValue> => {
  const [value, setValue] = createSignal(source().get());

  createEffect(() => {
    const current = source();
    let isLive = true;
    let isScheduled = false;

    setValue(() => current.get());

    const stop = current.subscribe(() => {
      if (isScheduled) {
        return;
      }

      isScheduled = true;
      queueMicrotask(() => {
        isScheduled = false;

        if (isLive) {
          setValue(() => current.get());
        }
      });
    });

    onCleanup(() => {
      isLive = false;
      stop();
    });
  });

  return value;
};
