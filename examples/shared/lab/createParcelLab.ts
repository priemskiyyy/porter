import { INITIAL_LAB_STATE } from "example-shared/lab/constants/lab";
import type { LabFault } from "example-shared/lab/types/LabFault";
import type { LabState } from "example-shared/lab/types/LabState";
import { createValueStore } from "example-shared/utils/createValueStore";

/**
 * The lab: the network's speed, whether the bucket is full, and the one-shot
 * faults armed for the next request that can suffer them.
 */
export const createParcelLab = () => {
  const state = createValueStore<LabState>(INITIAL_LAB_STATE);

  const update = (change: Partial<LabState>) => {
    state.set(Object.freeze({ ...state.get(), ...change }));
  };

  return {
    state,
    setSpeed: (speed: LabState["speed"]) => update({ speed }),
    setQuota: (quota: LabState["quota"]) => update({ quota }),
    arm: (fault: LabFault) => {
      if (state.get().armed.includes(fault)) {
        return;
      }

      update({ armed: [...state.get().armed, fault] });
    },
    // Consumes an armed fault: true once, for the request that suffers it.
    take: (fault: LabFault) => {
      const { armed } = state.get();

      if (!armed.includes(fault)) {
        return false;
      }

      update({ armed: armed.filter((entry) => entry !== fault) });

      return true;
    },
    reset: () => state.set(INITIAL_LAB_STATE),
  };
};
