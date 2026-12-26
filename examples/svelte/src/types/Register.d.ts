import type { ParcelPorter } from "example-shared/runtime/types/ParcelPorter";

declare module "@priemskiyyy/porter-svelte" {
  // Declaration merging needs an interface.
  interface Register {
    porter: ParcelPorter;
  }
}
