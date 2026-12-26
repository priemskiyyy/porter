import type { NetworkEntry } from "example-shared/backend/types/NetworkEntry";
import { NETWORK_WORDS } from "example-shared/formatting/constants/networkWords";

// A status code as the page saw it, or what happened instead of an answer.
export const formatNetworkOutcome = (outcome: NetworkEntry["outcome"]) => {
  if (typeof outcome === "number") {
    return outcome.toString();
  }

  return NETWORK_WORDS[outcome];
};
