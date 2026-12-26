/**
 * A one-shot failure the lab arms for the next request that can suffer it.
 *
 * - `drop`: the connection drops halfway through an upload.
 * - `lose-answer`: the bucket stores the file, then the answer never arrives.
 * - `expire-grant`: the signature has expired when the bucket checks it.
 * - `rate-limit`: the bucket answers 429 with a Retry-After of two seconds.
 * - `fail-confirm`: the Parcel server loses the connection while confirming.
 */
export type LabFault =
  "drop" | "lose-answer" | "expire-grant" | "rate-limit" | "fail-confirm";
