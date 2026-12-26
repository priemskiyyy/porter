import type { createParcelBucket } from "example-shared/backend/createParcelBucket";

/** The simulated bucket one Parcel runtime uploads to. */
export type ParcelBucket = ReturnType<typeof createParcelBucket>;
