import { XIcon } from "@phosphor-icons/react";
import type { Transfer } from "@priemskiyyy/porter";
import { useTransfer } from "@priemskiyyy/porter-react";
import type React from "react";

import { ERROR_WORDS } from "example-shared/formatting/constants/errorWords";
import { formatFileName } from "example-shared/formatting/formatFileName";
import { formatProgress } from "example-shared/formatting/formatProgress";
import { formatTransferStatus } from "example-shared/formatting/formatTransferStatus";
import { STATUS_TONES } from "example-shared/ui/constants/tones";
import { buttonStyles } from "example-shared/ui/styles/buttonStyles";
import { isTransferEnded } from "example-shared/utils/isTransferEnded";
import { EffectBadge } from "src/components/Badge/EffectBadge";
import { StatusBadge } from "src/components/Badge/StatusBadge";
import { ProgressBar } from "src/components/ProgressBar/ProgressBar";

type UploadRowProps = { transfer: Transfer };

export const UploadRow: React.FunctionComponent<UploadRowProps> = ({
  transfer,
}) => {
  const state = useTransfer(transfer);
  const name = formatFileName(transfer.key);

  if (state === null) {
    return null;
  }

  return (
    <li aria-label={name} className="flex flex-col gap-2 px-4 py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <span className="min-w-0 flex-1 truncate text-sm font-semibold">
          {name}
        </span>
        <StatusBadge
          status={state.status}
          label={formatTransferStatus(state)}
        />
        <button
          type="button"
          aria-label={`Cancel ${name}`}
          disabled={isTransferEnded(state)}
          onClick={transfer.cancel}
          className={buttonStyles({ variant: "ghost", size: "tiny" })}
        >
          <XIcon aria-hidden="true" size={12} weight="bold" />
          Cancel
        </button>
      </div>
      <ProgressBar
        label={`${name} progress`}
        progress={state.progress}
        tone={STATUS_TONES[state.status]}
      />
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
        <span className="font-mono tabular-nums">
          {formatProgress(state.progress)} · attempt {state.attempt}
        </span>
        {state.status === "failed" || state.status === "cancelled" ? (
          <EffectBadge effect={state.effect} />
        ) : null}
      </div>
      {state.status === "failed" || state.status === "retrying" ? (
        <p className="text-sm text-rose-700 dark:text-rose-300">
          {ERROR_WORDS[state.error.code]}
        </p>
      ) : null}
    </li>
  );
};
