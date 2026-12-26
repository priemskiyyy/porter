import type { NetworkEntry } from "example-shared/backend/types/NetworkEntry";

/** Every way a request can end without a status code, in the words the page shows. */
export const NETWORK_WORDS: Record<
  Exclude<NetworkEntry["outcome"], number>,
  string
> = Object.freeze({
  pending: "Pending",
  dropped: "Dropped",
  lost: "Answer lost",
  aborted: "Aborted",
});
