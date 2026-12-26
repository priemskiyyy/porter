import { PorterError } from "@priemskiyyy/porter";

// Checked before each request leaves, so a transport that sends regardless
// still sends nothing after a cancel.
export const throwIfCancelled = (signal: AbortSignal) => {
  if (signal.aborted) {
    throw new PorterError({ code: "CANCELLED" });
  }
};
