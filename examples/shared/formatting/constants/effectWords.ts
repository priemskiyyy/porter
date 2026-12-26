import type { DestinationEffect } from "@priemskiyyy/porter";

/** What each effect means for the file, in words true of any storage. */
export const EFFECT_WORDS: Record<
  DestinationEffect,
  { label: string; description: string }
> = Object.freeze({
  none: {
    label: "Nothing stored",
    description:
      "No byte that could change the file left, or the storage said it kept nothing.",
  },
  unknown: {
    label: "May be stored",
    description:
      "Bytes may have arrived, and nothing confirmed or ruled out that the storage kept them.",
  },
  committed: {
    label: "Stored",
    description: "The storage acknowledged the file.",
  },
});
