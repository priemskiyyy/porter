import type { ObservableValue } from "@priemskiyyy/porter";

import type { ReadableValue } from "../../types/ReadableValue.js";

type Latest<TValue> = { observable: ObservableValue<TValue>; value: TValue };

// The effect keeps the latest value of the observable it subscribed to. A
// new handle is read at once, before its subscription exists, so a handle
// and its state always arrive together. Effects never run on the server, so
// a server render reads `initial`.
export const useObservableValue = <TValue>(
  observable: () => ObservableValue<TValue>,
  initial: TValue,
): ReadableValue<TValue> => {
  let latest: Latest<TValue> | null = $state.raw(null);

  $effect(() => {
    const current = observable();

    const handleChange = () => {
      latest = { observable: current, value: current.get() };
    };

    handleChange();

    return current.subscribe(handleChange);
  });

  const value = $derived.by(() => {
    const current = observable();

    if (latest === null) {
      return initial;
    }

    if (latest.observable !== current) {
      return current.get();
    }

    return latest.value;
  });

  return {
    get current() {
      return value;
    },
  };
};
