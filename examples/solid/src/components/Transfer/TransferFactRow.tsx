import type { TransferState } from "@priemskiyyy/porter";
import type { Component } from "solid-js";

import {
  ANSWER_WORDS,
  FACT_WORDS,
} from "example-shared/formatting/constants/factWords";
import { getTransferFacts } from "example-shared/formatting/getTransferFacts";
import { ANSWER_ICONS, ICONS } from "example-shared/ui/constants/icons";
import { ANSWER_TONES } from "example-shared/ui/constants/tones";
import { Badge } from "src/components/Badge/Badge";
import { BaseIcon } from "src/components/BaseIcon/BaseIcon";

type Fact = keyof ReturnType<typeof getTransferFacts>;

const FACT_ICONS: Record<Fact, string> = Object.freeze({
  sent: ICONS.cloudArrowUp,
  stored: ICONS.hardDrives,
  confirmed: ICONS.tray,
});

type TransferFactRowProps = { fact: Fact; state: TransferState };

export const TransferFactRow: Component<TransferFactRowProps> = (props) => {
  const answer = () => getTransferFacts(props.state)[props.fact];

  return (
    <li
      aria-label={FACT_WORDS[props.fact].label}
      class="flex items-start gap-3 py-3"
    >
      <span
        aria-hidden="true"
        class="flex size-8 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
      >
        <BaseIcon src={FACT_ICONS[props.fact]} size="regular" />
      </span>
      <div class="flex min-w-0 flex-1 flex-col gap-1">
        <div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <span class="font-medium">{FACT_WORDS[props.fact].label}</span>
          <Badge tone={ANSWER_TONES[answer()]}>
            <BaseIcon src={ANSWER_ICONS[answer()]} size="xsmall" />
            {ANSWER_WORDS[answer()]}
          </Badge>
        </div>
        <p class="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
          {FACT_WORDS[props.fact].description}
        </p>
      </div>
    </li>
  );
};
