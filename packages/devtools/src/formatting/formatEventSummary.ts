import type { PorterDiagnosticEvent } from "@priemskiyyy/porter";

export const formatEventSummary = (event: PorterDiagnosticEvent) => {
  if (event.type === "transfer-queued" || event.type === "cleanup-failed") {
    return "";
  }

  if (event.type === "attempt-started") {
    return `attempt ${event.transfer.attempt}`;
  }

  if (event.type === "stage-entered") {
    return `attempt ${event.transfer.attempt} · ${event.stage}`;
  }

  if (event.type === "attempt-failed") {
    return `attempt ${event.transfer.attempt} · ${event.error.code} · effect ${event.effect}`;
  }

  if (event.type === "retry-scheduled") {
    return `attempt ${event.transfer.attempt} · retry in ${event.delay} ms`;
  }

  if (event.type === "transfer-succeeded") {
    return `completion ${event.completion}`;
  }

  if (event.type === "transfer-failed") {
    return `${event.error.code} · effect ${event.effect}`;
  }

  if (event.type === "transfer-cancelled") {
    return `effect ${event.effect}`;
  }

  if (event.type === "operation-failed") {
    return `${event.operation} · ${event.error.code}`;
  }

  if (event.type === "porter-disposed") {
    return "";
  }

  // Closes the union at compile time; a type from a newer Porter than this build gets an empty summary, not a throw.
  event satisfies never;

  return "";
};
