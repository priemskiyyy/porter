import type { TransferState } from "@priemskiyyy/porter";
import type { Component } from "solid-js";

import { getProgressShare } from "example-shared/formatting/getProgressShare";
import { STATUS_TONES } from "example-shared/ui/constants/tones";
import {
  PROGRESS_TRACK_CLASS_NAME,
  progressStyles,
} from "example-shared/ui/styles/progressStyles";

type TransferProgressBarProps = { label: string; state: TransferState };

export const TransferProgressBar: Component<TransferProgressBarProps> = (
  props,
) => {
  const percent = () => {
    const share = getProgressShare(props.state.progress);

    if (share === null) {
      return null;
    }

    return Math.round(share * 100);
  };

  return (
    <div
      role="progressbar"
      aria-label={props.label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent() ?? undefined}
      class={PROGRESS_TRACK_CLASS_NAME}
    >
      <div
        class={progressStyles({ tone: STATUS_TONES[props.state.status] })}
        style={{ width: `${percent() ?? 0}%` }}
      />
    </div>
  );
};
