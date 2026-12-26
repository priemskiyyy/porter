import type { PorterErrorCode } from "@priemskiyyy/porter";

import type { SharedFile } from "example-shared/parcel/types/SharedFile";

/** What the app knows of Parcel's inbox: loading, its files, or why it has none. */
export type SharedFiles =
  | { state: "loading" }
  | { state: "loaded"; files: SharedFile[] }
  | { state: "failed"; code: PorterErrorCode };
