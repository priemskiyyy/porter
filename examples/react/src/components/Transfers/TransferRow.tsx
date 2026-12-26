import type { Transfer } from "@priemskiyyy/porter";
import { useTransfer } from "@priemskiyyy/porter-react";
import type React from "react";

import { ERROR_WORDS } from "example-shared/formatting/constants/errorWords";
import { formatClockTime } from "example-shared/formatting/formatClockTime";
import { formatFileName } from "example-shared/formatting/formatFileName";
import { formatProgress } from "example-shared/formatting/formatProgress";
import { formatTransferStatus } from "example-shared/formatting/formatTransferStatus";
import { tagStyles } from "example-shared/ui/styles/tagStyles";
import { EffectBadge } from "src/components/Badge/EffectBadge";
import { StatusBadge } from "src/components/Badge/StatusBadge";

type TransferRowProps = { transfer: Transfer };

export const TransferRow: React.FunctionComponent<TransferRowProps> = ({
  transfer,
}) => {
  const state = useTransfer(transfer);

  if (state === null) {
    return null;
  }

  const details = [
    `#${transfer.id}`,
    `attempt ${state.attempt}`,
    formatProgress(state.progress),
    formatClockTime(state.timestamps.created),
  ];

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-2 py-3">
      <span className="min-w-0 truncate font-semibold">
        {formatFileName(transfer.key)}
      </span>
      <span className={tagStyles()}>{transfer.storage.name}</span>
      <StatusBadge status={state.status} label={formatTransferStatus(state)} />
      <span className="flex flex-wrap gap-x-1.5 font-mono text-sm text-zinc-500 dark:text-zinc-400 tabular-nums">
        {details.map((detail) => (
          <span
            key={detail}
            className="after:ml-1.5 after:content-['·'] last:after:content-none"
          >
            {detail}
          </span>
        ))}
      </span>
      <span className="flex w-full lg:ml-auto lg:w-auto">
        <EffectBadge effect={state.effect} />
      </span>
      {state.status === "failed" || state.status === "retrying" ? (
        <p className="flex w-full flex-wrap items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
          {ERROR_WORDS[state.error.code]}
          <code className={tagStyles()}>{state.error.code}</code>
        </p>
      ) : null}
    </li>
  );
};
