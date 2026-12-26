import type { HeldAttempt } from "src/mock/types/HeldAttempt";
import type { MockAttempt } from "src/mock/types/MockAttempt";
import type { MockFile } from "src/mock/types/MockFile";

/**
 * The test's side of a mock storage.
 *
 * @example
 * ```ts
 * const { storage, control } = createMockStorage();
 *
 * control.script({ outcome: "hold" });
 * ```
 */
export type MockStorageControl = {
  /** Plans the next attempts, in order; an unplanned attempt succeeds. */
  script: (...attempts: MockAttempt[]) => void;
  /** Attempts waiting on `hold`, oldest first. */
  held: () => HeldAttempt[];
  /** A stored file, or `null`. */
  file: (key: string) => MockFile | null;
  /** Puts a file in place without a write, as another client would. */
  seed: (key: string, bytes: Uint8Array, contentType?: string) => void;
  /** Every provider call so far, as `"write:<key>"`, `"stat:<key>"` and so on. */
  calls: () => string[];
  /** Sessions created and not yet disposed. */
  sessions: () => number;
};
