/**
 * How a transfer answers one of its three facts. `maybe` is an unknown
 * effect: bytes may have arrived, and nothing ruled out that they were kept.
 * `pending` is a fact not true yet while the transfer still runs.
 */
export type FactAnswer = "yes" | "maybe" | "no" | "pending";
