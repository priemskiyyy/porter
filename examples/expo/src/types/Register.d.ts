import type { porter } from "src/storage/porter";

// Declaration merging needs an interface: this is how the binding's hooks learn Parcel's Porter.
declare module "@priemskiyyy/porter-react" {
  interface Register {
    porter: typeof porter;
  }
}
