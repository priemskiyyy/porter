import type { NetworkEntry } from "example-shared/backend/types/NetworkEntry";
import type { Tone } from "example-shared/types/Tone";

// A 2xx answer is fine, anything else is not; what never arrived is a warning.
export const getNetworkTone = (outcome: NetworkEntry["outcome"]): Tone => {
  if (outcome === "pending") {
    return "info";
  }

  if (typeof outcome === "number") {
    if (outcome < 300) {
      return "positive";
    }

    return "danger";
  }

  return "warning";
};
