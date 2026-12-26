import type { createParcelRuntime } from "example-shared/runtime/createParcelRuntime";

/** One Parcel, with everything it talks to. */
export type ParcelRuntime = ReturnType<typeof createParcelRuntime>;
