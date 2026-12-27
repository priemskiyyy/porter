import type { DestinationEffect } from "src/types/DestinationEffect";
import type { PorterErrorCode } from "src/types/PorterErrorCode";
import type { WriteMode } from "src/types/WriteMode";

/** What one request to the provider comes back with. */
export type Outcome = {
  /** Kept; refused because the provider is busy; lost, so that nobody knows; or refused for good. */
  kind: "kept" | "busy" | "lost" | "refused";
  /** The Retry-After of one that is busy. */
  wait: number | null;
};

export type Plan = {
  mode: WriteMode;
  attempts: number;
  base: number;
  maximum: number;
  outcomes: Outcome[];
  /** What your backend answers each time it is asked to confirm; `null` when the write asks nobody. */
  confirmations: ("yes" | "lost" | "no")[] | null;
};

export type Ending = {
  status: "succeeded" | "failed";
  completion: "provider" | "application" | null;
  code: PorterErrorCode | null;
  effect: DestinationEffect;
  attempt: number;
  /** How often the file was sent, and how often the backend was asked. */
  sent: number;
  asked: number;
  waits: number[];
};

export const KEPT: Outcome = { kind: "kept", wait: null };

const CODES = {
  busy: "RATE_LIMITED",
  lost: "NETWORK",
  refused: "UNAUTHORIZED",
} satisfies Record<string, PorterErrorCode>;

/** docs/retries-and-cancellation.md, in one loop. The jitter is always a half. */
export const foldWrite = ({
  mode,
  attempts,
  base,
  maximum,
  outcomes,
  confirmations,
}: Plan): Ending => {
  const waits: number[] = [];
  let isUnknown = false;
  let isKept = false;
  let sent = 0;
  let asked = 0;

  for (let attempt = 1; ; attempt += 1) {
    let failure: "busy" | "lost" | "refused" | null = null;
    let wait: number | null = null;

    if (!isKept) {
      const outcome = outcomes[sent] ?? KEPT;

      sent += 1;

      if (outcome.kind === "kept") {
        isKept = true;
      } else {
        failure = outcome.kind;
        wait = outcome.kind === "busy" ? outcome.wait : null;
        isUnknown = isUnknown || outcome.kind === "lost";
      }
    }

    if (isKept && confirmations !== null) {
      const answer = confirmations[asked] ?? "yes";

      asked += 1;

      if (answer !== "yes") {
        failure = answer === "lost" ? "lost" : "refused";
      }
    }

    const told = { attempt, sent, asked, waits };

    if (failure === null) {
      return {
        ...told,
        status: "succeeded",
        completion: confirmations === null ? "provider" : "application",
        code: null,
        effect: "committed",
      };
    }

    const unkept = isUnknown ? "unknown" : "none";
    const effect = isKept ? "committed" : unkept;

    const mayTryAgain =
      failure !== "refused" &&
      attempt < attempts &&
      (effect !== "unknown" || mode === "upsert") &&
      (wait ?? 0) <= maximum;

    if (!mayTryAgain) {
      return {
        ...told,
        status: "failed",
        completion: null,
        code: CODES[failure],
        effect,
      };
    }

    waits.push(
      Math.max(
        wait ?? 0,
        Math.floor(Math.min(maximum, base * 2 ** (attempt - 1)) / 2),
      ),
    );
  }
};
