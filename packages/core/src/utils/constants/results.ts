import type { StatResult } from "src/types/StatResult";

/** The one answer for a file that is not there, shared so answers compare by identity. */
export const MISSING_RESULT: Extract<StatResult, { status: "missing" }> =
  Object.freeze({ status: "missing" });
