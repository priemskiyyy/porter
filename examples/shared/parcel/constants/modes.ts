import type { WriteMode } from "@priemskiyyy/porter";

const modes: WriteMode[] = ["create", "upsert"];

/** The write modes Parcel's inbox offers, in the order its switch lists them. */
export const WRITE_MODES = Object.freeze(modes);
