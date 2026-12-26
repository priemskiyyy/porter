import type React from "react";

import { ANSWER_WORDS } from "example-shared/formatting/constants/factWords";
import type { FactAnswer } from "example-shared/types/FactAnswer";
import { ANSWER_TONES } from "example-shared/ui/constants/tones";
import { Badge } from "src/components/Badge/Badge";
import { ANSWER_ICONS } from "src/utils/constants/icons";

type AnswerBadgeProps = { answer: FactAnswer };

export const AnswerBadge: React.FunctionComponent<AnswerBadgeProps> = ({
  answer,
}) => {
  const AnswerIcon = ANSWER_ICONS[answer];

  return (
    <Badge tone={ANSWER_TONES[answer]}>
      <AnswerIcon aria-hidden="true" size={12} weight="bold" />
      {ANSWER_WORDS[answer]}
    </Badge>
  );
};
