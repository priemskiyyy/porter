/** One request the page made to the simulated bucket or the Parcel server. */
export type NetworkEntry = {
  id: number;
  method: "PUT" | "POST";
  path: string;
  /** The status the page saw, or what happened instead. */
  outcome: number | "pending" | "dropped" | "lost" | "aborted";
  bytes: number | null;
  started: number;
  ended: number | null;
};
