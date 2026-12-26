import { Porter, source } from "@priemskiyyy/porter";
import type { PorterDiagnostics } from "@priemskiyyy/porter";
import { createMockStorage, createTestClock } from "@priemskiyyy/porter/mock";

// Every queued promise continuation runs, and the event log's one notification with them.
export const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

export const photo = () =>
  source.bytes(new TextEncoder().encode("jpeg!"), {
    contentType: "image/jpeg",
  });

// The adapter's name tells two Porters apart on screen.
export const createPorter = (adapter = "mock") => {
  const { storage, control } = createMockStorage();

  const porter = new Porter({
    storages: { uploads: { ...storage, name: adapter } },
    clock: createTestClock({ now: 1_760_000_000_000 }),
  });

  return { porter, control };
};

// The diagnostics are frozen, so a spy cannot count their subscribers; this view does.
export const countSubscriptions = (diagnostics: PorterDiagnostics) => {
  const live = { snapshots: 0, events: 0 };

  const counted: PorterDiagnostics = {
    get: diagnostics.get,
    subscribe: (listener) => {
      live.snapshots += 1;

      const stop = diagnostics.subscribe(listener);

      return () => {
        live.snapshots -= 1;
        stop();
      };
    },
    events: {
      subscribe: (listener) => {
        live.events += 1;

        const stop = diagnostics.events.subscribe(listener);

        return () => {
          live.events -= 1;
          stop();
        };
      },
    },
  };

  return { live, diagnostics: counted };
};
