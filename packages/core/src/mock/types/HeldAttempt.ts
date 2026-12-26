import type { PorterErrorCode } from "src/types/PorterErrorCode";

/**
 * A write attempt a mock storage is holding, for the test to finish.
 *
 * @example
 * ```ts
 * const [held] = control.held();
 * held?.release();
 * ```
 */
export type HeldAttempt = {
  key: string;
  attempt: number;
  /** Finishes the attempt successfully. */
  release: () => void;
  /** Finishes the attempt with a failure, after reporting the effect. */
  fail: (code: PorterErrorCode, effect?: "none" | "unknown") => void;
};
