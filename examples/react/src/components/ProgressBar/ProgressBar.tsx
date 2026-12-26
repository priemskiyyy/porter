import type { TransferProgress } from "@priemskiyyy/porter";
import type React from "react";

import { getProgressShare } from "example-shared/formatting/getProgressShare";
import type { Tone } from "example-shared/types/Tone";
import {
  PROGRESS_TRACK_CLASS_NAME,
  progressStyles,
} from "example-shared/ui/styles/progressStyles";

type ProgressBarProps = {
  label: string;
  progress: TransferProgress;
  tone: Tone;
};

export const ProgressBar: React.FunctionComponent<ProgressBarProps> = ({
  label,
  progress,
  tone,
}) => {
  const share = getProgressShare(progress);

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={share === null ? undefined : Math.round(share * 100)}
      className={PROGRESS_TRACK_CLASS_NAME}
    >
      <div
        className={progressStyles({ tone })}
        style={{ width: `${(share ?? 0) * 100}%` }}
      />
    </div>
  );
};
