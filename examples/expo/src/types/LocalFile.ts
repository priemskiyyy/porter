import type { UriSource } from "@priemskiyyy/porter";

/** A file on the phone: its name, which becomes its key, and the source a write sends. */
export type LocalFile = { name: string; source: UriSource };
