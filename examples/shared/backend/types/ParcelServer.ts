import type { createParcelServer } from "example-shared/backend/createParcelServer";

/** Parcel's own backend, inside the page. */
export type ParcelServer = ReturnType<typeof createParcelServer>;
