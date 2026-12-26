import type { FACT_WORDS } from "example-shared/formatting/constants/factWords";

/** The three facts of a transfer, in the order they can become true. */
export const TRANSFER_FACTS: (keyof typeof FACT_WORDS)[] = [
  "sent",
  "stored",
  "confirmed",
];
