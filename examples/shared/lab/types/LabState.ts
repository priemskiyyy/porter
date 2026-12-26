import type { LabFault } from "example-shared/lab/types/LabFault";

/** Everything the lab controls, as one frozen snapshot. */
export type LabState = {
  speed: "fast" | "slow";
  quota: "open" | "full";
  armed: LabFault[];
};
