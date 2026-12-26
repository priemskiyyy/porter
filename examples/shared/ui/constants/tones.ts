import type {
  DestinationEffect,
  PorterDiagnosticEvent,
  PorterSnapshot,
  TransferState,
} from "@priemskiyyy/porter";

import type { FactAnswer } from "example-shared/types/FactAnswer";
import type { Tone } from "example-shared/types/Tone";

/** The tone of every transfer status. */
export const STATUS_TONES: Record<TransferState["status"], Tone> =
  Object.freeze({
    queued: "neutral",
    running: "accent",
    retrying: "warning",
    succeeded: "positive",
    failed: "danger",
    cancelled: "neutral",
  });

/** The tone of every effect. */
export const EFFECT_TONES: Record<DestinationEffect, Tone> = Object.freeze({
  none: "neutral",
  unknown: "warning",
  committed: "positive",
});

/** The tone of Porter's own state. */
export const PORTER_STATE_TONES: Record<PorterSnapshot["state"], Tone> =
  Object.freeze({
    active: "positive",
    disposed: "neutral",
  });

/** The tone of every diagnostic event. */
export const EVENT_TONES: Record<PorterDiagnosticEvent["type"], Tone> =
  Object.freeze({
    "transfer-queued": "neutral",
    "attempt-started": "accent",
    "stage-entered": "info",
    "attempt-failed": "warning",
    "retry-scheduled": "warning",
    "transfer-succeeded": "positive",
    "transfer-failed": "danger",
    "transfer-cancelled": "neutral",
    "cleanup-failed": "danger",
    "operation-failed": "danger",
    "porter-disposed": "neutral",
  });

/** The tone of every answer a fact can give. */
export const ANSWER_TONES: Record<FactAnswer, Tone> = Object.freeze({
  yes: "positive",
  maybe: "warning",
  no: "neutral",
  pending: "info",
});
