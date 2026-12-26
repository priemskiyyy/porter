import type { createGrants } from "example-shared/backend/createGrants";

/** The signatures one Parcel server issued. */
export type Grants = ReturnType<typeof createGrants>;
