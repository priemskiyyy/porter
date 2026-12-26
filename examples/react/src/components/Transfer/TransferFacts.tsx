import type { TransferState } from "@priemskiyyy/porter";
import type React from "react";

import { EFFECT_WORDS } from "example-shared/formatting/constants/effectWords";
import { FACT_WORDS } from "example-shared/formatting/constants/factWords";
import { formatProgress } from "example-shared/formatting/formatProgress";
import { getTransferFacts } from "example-shared/formatting/getTransferFacts";
import { AnswerBadge } from "src/components/Badge/AnswerBadge";
import { TransferFact } from "src/components/Transfer/TransferFact";

type TransferFactsProps = { state: TransferState };

/** Sent, stored and confirmed, each answered on its own and never from another. */
export const TransferFacts: React.FunctionComponent<TransferFactsProps> = ({
  state,
}) => {
  const { sent, stored, confirmed } = getTransferFacts(state);

  return (
    <ol
      aria-label="Transfer facts"
      className="flex flex-col divide-y divide-zinc-200/70 dark:divide-zinc-800"
    >
      <TransferFact
        number={1}
        label={FACT_WORDS.sent.label}
        description={`${formatProgress(state.progress)}. ${FACT_WORDS.sent.description}`}
        answer={<AnswerBadge answer={sent} />}
      />
      <TransferFact
        number={2}
        label={FACT_WORDS.stored.label}
        description={EFFECT_WORDS[state.effect].description}
        answer={<AnswerBadge answer={stored} />}
      />
      <TransferFact
        number={3}
        label={FACT_WORDS.confirmed.label}
        description={FACT_WORDS.confirmed.description}
        answer={<AnswerBadge answer={confirmed} />}
      />
    </ol>
  );
};
