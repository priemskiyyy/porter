import type { createParcelLab } from "example-shared/lab/createParcelLab";

/** The lab one Parcel runtime is broken by. */
export type ParcelLab = ReturnType<typeof createParcelLab>;
