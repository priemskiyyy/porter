import type { LabFault } from "example-shared/lab/types/LabFault";
import type { LabState } from "example-shared/lab/types/LabState";
import type { Option } from "src/types/Option";

/** Slow carries a large video for long enough to cancel it halfway. */
export const SPEED_OPTIONS: Option<LabState["speed"]>[] = [
  { value: "fast", label: "Fast" },
  { value: "slow", label: "Slow" },
];

/** A full bucket refuses every file, and keeps nothing. */
export const QUOTA_OPTIONS: Option<LabState["quota"]>[] = [
  { value: "open", label: "Room left" },
  { value: "full", label: "Full" },
];

/** Every fault the lab can arm, in the order an upload meets them. */
export const FAULT_ORDER: LabFault[] = [
  "rate-limit",
  "expire-grant",
  "drop",
  "lose-answer",
  "fail-confirm",
];
