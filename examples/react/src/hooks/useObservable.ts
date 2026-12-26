import type { ObservableValue } from "@priemskiyyy/porter";
import { useSyncExternalStore } from "react";

/** Reads one of the simulated world's stores: the lab, the network log or the shared files. */
export const useObservable = <T>(observable: ObservableValue<T>) =>
  useSyncExternalStore(observable.subscribe, observable.get, observable.get);
