import type { ParcelPorter } from "example-shared/runtime/types/ParcelPorter";

declare module "@priemskiyyy/porter-solid" {
  // Declaration merging needs an interface.
  interface Register {
    porter: ParcelPorter;
  }
}
