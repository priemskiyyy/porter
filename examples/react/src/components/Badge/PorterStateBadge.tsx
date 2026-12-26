import { useDiagnostics } from "@priemskiyyy/porter-react";
import type React from "react";

import { PORTER_STATE_WORDS } from "example-shared/formatting/constants/porterStateWords";
import { PORTER_STATE_TONES } from "example-shared/ui/constants/tones";
import { dotStyles } from "example-shared/ui/styles/dotStyles";
import { Badge } from "src/components/Badge/Badge";

export const PorterStateBadge: React.FunctionComponent = () => {
  const { state } = useDiagnostics();
  const tone = PORTER_STATE_TONES[state];

  return (
    <Badge tone={tone}>
      <span aria-hidden="true" className={dotStyles({ tone })} />
      {PORTER_STATE_WORDS[state]}
    </Badge>
  );
};
