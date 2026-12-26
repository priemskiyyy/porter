/** How one conformance suite ended on the device: every check it passed, or the one that failed. */
export type CheckReport =
  | { suite: string; status: "passed"; passed: string[] }
  | { suite: string; status: "failed"; message: string; cause: string | null };
