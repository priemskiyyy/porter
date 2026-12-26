import type { WriteMode } from "@priemskiyyy/porter";

import type { Option } from "src/types/Option";

/** Create is signed with If-None-Match, so the bucket itself refuses a file that is there. */
export const MODE_OPTIONS: Option<WriteMode>[] = [
  { value: "create", label: "Create" },
  { value: "upsert", label: "Upsert" },
];
