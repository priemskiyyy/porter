import type { getTransferFacts } from "example-shared/formatting/getTransferFacts";
import type { FactAnswer } from "example-shared/types/FactAnswer";

/** The three facts of an upload, each with what it does and does not say. */
export const FACT_WORDS: Record<
  keyof ReturnType<typeof getTransferFacts>,
  { label: string; description: string }
> = Object.freeze({
  sent: {
    label: "Bytes sent",
    description:
      "Every byte left the page. It says nothing about what the bucket kept.",
  },
  stored: {
    label: "Stored by the bucket",
    description:
      "The bucket acknowledged the file, as the adapter reported it.",
  },
  confirmed: {
    label: "Confirmed by Parcel",
    description:
      "Parcel's server confirmed the version the bucket kept, so the studio sees it.",
  },
});

/** Every answer a fact can give, in the words the page shows. */
export const ANSWER_WORDS: Record<FactAnswer, string> = Object.freeze({
  yes: "Yes",
  maybe: "Maybe",
  no: "No",
  pending: "Not yet",
});
