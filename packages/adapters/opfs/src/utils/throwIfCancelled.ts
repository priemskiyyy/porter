import { PorterError } from "@priemskiyyy/porter";

export const throwIfCancelled = (signal: AbortSignal) => {
  if (signal.aborted) {
    throw new PorterError({ code: "CANCELLED" });
  }
};
