import type { LabState } from "example-shared/lab/types/LabState";

/** A healthy lab: fast, with room, nothing armed. Only the lab breaks things. */
export const INITIAL_LAB_STATE: LabState = Object.freeze({
  speed: "fast",
  quota: "open",
  armed: [],
});

/** Bytes the simulated network carries per tick, by speed. */
export const BYTES_PER_TICK: Record<LabState["speed"], number> = Object.freeze({
  fast: 262_144,
  slow: 32_768,
});

/** Milliseconds between two ticks of the simulated network. */
export const TICK = 60;

/** Milliseconds the Parcel server takes to sign or confirm. */
export const SERVER_LATENCY = 180;

/** Seconds the bucket asks a rate-limited client to wait. */
export const RETRY_AFTER_SECONDS = 2;
