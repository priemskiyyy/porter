import type { WriteResult } from "@priemskiyyy/porter";

/** Who said a write is done, in the words the page shows. */
export const COMPLETION_WORDS: Record<WriteResult["completion"], string> =
  Object.freeze({
    provider: "The storage committed it.",
    application: "Parcel confirmed it.",
  });
