import type { ParcelPorter } from "example-shared/runtime/types/ParcelPorter";

// Declaration merging needs an interface.
declare module "@priemskiyyy/porter-react" {
  interface Register {
    porter: ParcelPorter;
  }
}
