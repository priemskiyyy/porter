import { MAXIMUM_TIMER } from "src/utils/constants/defaults";
import { PorterError } from "src/utils/PorterError";

// A duration is finite milliseconds above zero, and no more than a timer holds. Absent, there is none.
export const getDuration = (value: number | undefined, name: string) => {
  if (value === undefined) {
    return null;
  }

  if (!Number.isFinite(value) || value <= 0 || value > MAXIMUM_TIMER) {
    throw new PorterError({
      code: "INVALID_CONFIGURATION",
      message: `${name} must be a positive number of milliseconds, at most ${MAXIMUM_TIMER}, not ${value}.`,
    });
  }

  return value;
};
