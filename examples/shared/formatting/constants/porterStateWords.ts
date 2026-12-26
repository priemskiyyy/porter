import type { PorterSnapshot } from "@priemskiyyy/porter";

/** Whether Parcel's Porter still admits uploads, in the words the page shows. */
export const PORTER_STATE_WORDS: Record<PorterSnapshot["state"], string> =
  Object.freeze({
    active: "Active",
    disposed: "Disposed",
  });
