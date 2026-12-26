import type { ObservableValue } from "@priemskiyyy/porter";
import { useSyncExternalStore } from "react";

// The observable's own subscribe is stable, so a render never resubscribes.
export const useObservable = <TValue>(
  observable: ObservableValue<TValue>,
  getServerSnapshot: () => TValue,
): TValue =>
  useSyncExternalStore(observable.subscribe, observable.get, getServerSnapshot);
