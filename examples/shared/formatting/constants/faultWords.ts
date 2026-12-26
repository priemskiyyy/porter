import type { LabFault } from "example-shared/lab/types/LabFault";

/** Every fault the lab can arm, with what it shows. */
export const FAULT_WORDS: Record<
  LabFault,
  { label: string; description: string }
> = Object.freeze({
  drop: {
    label: "Drop the connection",
    description:
      "The next upload loses its connection halfway. A create may have reached the bucket, so Porter does not replay it; an upsert is retried.",
  },
  "lose-answer": {
    label: "Lose the answer",
    description:
      "The bucket keeps the next file, then its answer never arrives. The file is in the bucket, and Porter says it may be.",
  },
  "expire-grant": {
    label: "Expire the signature",
    description:
      "The bucket refuses the next upload's signature. It kept nothing, and Porter says so.",
  },
  "rate-limit": {
    label: "Rate-limit the bucket",
    description:
      "The bucket answers 429 with Retry-After. Nothing was sent, so Porter waits and retries.",
  },
  "fail-confirm": {
    label: "Fail the confirmation",
    description:
      "Parcel's server drops the connection while confirming. The file is in the bucket, so only the confirmation is retried.",
  },
});
