import type { PorterDiagnosticEvent } from "@priemskiyyy/porter";

import { COMPLETION_WORDS } from "example-shared/formatting/constants/completionWords";
import { EFFECT_WORDS } from "example-shared/formatting/constants/effectWords";
import { ERROR_WORDS } from "example-shared/formatting/constants/errorWords";
import { STAGE_WORDS } from "example-shared/formatting/constants/statusWords";
import { formatDuration } from "example-shared/formatting/formatDuration";

/**
 * What a diagnostic event adds to its headline, as sentences: the stage, the
 * error, the effect, the wait or who confirmed it. `null` when the headline
 * says it all.
 */
export const describeEvent = (event: PorterDiagnosticEvent) => {
  const details: string[] = [];

  if ("stage" in event) {
    details.push(`${STAGE_WORDS[event.stage]}.`);
  }

  if ("error" in event) {
    details.push(ERROR_WORDS[event.error.code]);
  }

  if ("effect" in event) {
    details.push(`${EFFECT_WORDS[event.effect].label}.`);
  }

  if ("delay" in event) {
    details.push(`Next attempt in ${formatDuration(event.delay)}.`);
  }

  if ("completion" in event) {
    details.push(COMPLETION_WORDS[event.completion]);
  }

  if (details.length === 0) {
    return null;
  }

  return details.join(" ");
};
