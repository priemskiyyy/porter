import { Porter, source } from "@priemskiyyy/porter";
import type { ObservableValue, Transfer } from "@priemskiyyy/porter";
import { createMockStorage } from "@priemskiyyy/porter/mock";

export const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

export const createPorter = () => {
  const { storage, control } = createMockStorage();
  const porter = new Porter({ storages: { photos: storage } });

  return { porter, control };
};

export const photo = () =>
  source.bytes(new TextEncoder().encode("jpeg"), { contentType: "image/jpeg" });

type LiveSubscriptions = {
  transfers: number;
  diagnostics: number;
  state: number;
};

// The observables are frozen, so a spy cannot count their listeners; these copies do.
export const countSubscriptions = (
  porter: ReturnType<typeof createPorter>["porter"],
  transfer: Transfer,
) => {
  const live: LiveSubscriptions = { transfers: 0, diagnostics: 0, state: 0 };

  const count =
    <TValue>(
      observable: ObservableValue<TValue>,
      name: keyof LiveSubscriptions,
    ): ObservableValue<TValue>["subscribe"] =>
    (listener) => {
      live[name] += 1;

      const stop = observable.subscribe(listener);

      return () => {
        live[name] -= 1;
        stop();
      };
    };

  porter.transfers = {
    get: porter.transfers.get,
    subscribe: count(porter.transfers, "transfers"),
  };
  porter.diagnostics = {
    ...porter.diagnostics,
    subscribe: count(porter.diagnostics, "diagnostics"),
  };

  return {
    live,
    transfer: {
      ...transfer,
      state: {
        get: transfer.state.get,
        subscribe: count(transfer.state, "state"),
      },
    },
  };
};
