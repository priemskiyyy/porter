import type { PorterErrorCode } from "src/types/PorterErrorCode";

/**
 * What the next write attempt on a mock storage does. `succeed` sends the
 * bytes in four progress steps and stores them. `fail` reports the effect it
 * names, then throws. `hold` waits for the test to release or fail it, and
 * answers `CANCELLED` if its transfer is cancelled first, unless it ignores
 * the abort.
 *
 * @example
 * ```ts
 * control.script({ outcome: "fail", code: "NETWORK", effect: "none" }, { outcome: "succeed" });
 * ```
 */
export type MockAttempt =
  | { outcome: "succeed" }
  | {
      outcome: "fail";
      code: PorterErrorCode;
      /** What reached the provider before the failure, `none` by default. */
      effect?: "none" | "unknown" | undefined;
      retryAfter?: number | undefined;
    }
  | { outcome: "hold"; ignoreAbort?: boolean | undefined };
