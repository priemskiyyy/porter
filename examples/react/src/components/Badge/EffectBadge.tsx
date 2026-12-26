import type { DestinationEffect } from "@priemskiyyy/porter";
import type React from "react";

import { EFFECT_WORDS } from "example-shared/formatting/constants/effectWords";
import { EFFECT_TONES } from "example-shared/ui/constants/tones";
import { Badge } from "src/components/Badge/Badge";
import { EFFECT_ICONS } from "src/utils/constants/icons";

type EffectBadgeProps = { effect: DestinationEffect };

export const EffectBadge: React.FunctionComponent<EffectBadgeProps> = ({
  effect,
}) => {
  const EffectIcon = EFFECT_ICONS[effect];

  return (
    <Badge tone={EFFECT_TONES[effect]}>
      <EffectIcon aria-hidden="true" size={12} weight="bold" />
      {EFFECT_WORDS[effect].label}
    </Badge>
  );
};
