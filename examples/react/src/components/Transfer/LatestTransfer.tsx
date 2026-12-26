import { BroadcastIcon } from "@phosphor-icons/react";
import { useTransfer, useTransfers } from "@priemskiyyy/porter-react";
import type React from "react";

import { EFFECT_WORDS } from "example-shared/formatting/constants/effectWords";
import { ERROR_WORDS } from "example-shared/formatting/constants/errorWords";
import { formatClockTime } from "example-shared/formatting/formatClockTime";
import { formatFileName } from "example-shared/formatting/formatFileName";
import { formatTransferStatus } from "example-shared/formatting/formatTransferStatus";
import { STATUS_TONES } from "example-shared/ui/constants/tones";
import { tagStyles } from "example-shared/ui/styles/tagStyles";
import { EffectBadge } from "src/components/Badge/EffectBadge";
import { StatusBadge } from "src/components/Badge/StatusBadge";
import { EmptyState } from "src/components/EmptyState/EmptyState";
import { ProgressBar } from "src/components/ProgressBar/ProgressBar";
import { TransferFacts } from "src/components/Transfer/TransferFacts";

export const LatestTransfer: React.FunctionComponent = () => {
  const transfers = useTransfers();

  const latest =
    transfers.filter((transfer) => transfer.storage.name === "inbox").at(-1) ??
    null;

  const state = useTransfer(latest);

  if (latest === null || state === null) {
    return (
      <EmptyState
        icon={BroadcastIcon}
        title="Nothing sent yet"
        description="Pick a file in the inbox. Its upload lands here, with what each side actually did."
      />
    );
  }

  const name = formatFileName(latest.key);

  // Keyed by the transfer, so each new one mounts afresh and flashes.
  return (
    <div
      key={latest.id}
      className="-m-2 flex animate-flash flex-col gap-4 rounded-xl p-2 motion-reduce:animate-none"
    >
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <p className="min-w-0 truncate text-lg font-semibold tracking-tight">
            {name}
          </p>
          <StatusBadge
            status={state.status}
            label={formatTransferStatus(state)}
          />
        </div>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-zinc-500 dark:text-zinc-400">
          <span className={tagStyles()}>{latest.storage.name}</span>
          <span className="font-mono tabular-nums">
            #{latest.id} · {formatClockTime(state.timestamps.created)}
          </span>
        </p>
        <ProgressBar
          label={`${name} progress`}
          progress={state.progress}
          tone={STATUS_TONES[state.status]}
        />
      </div>
      <TransferFacts state={state} />
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 gap-y-2 rounded-xl bg-zinc-100/70 p-4 text-sm dark:bg-zinc-800/40">
        <dt className="text-zinc-500 dark:text-zinc-400">Effect</dt>
        <dd className="flex flex-col items-start gap-1">
          <EffectBadge effect={state.effect} />
          <span className="text-zinc-600 dark:text-zinc-400">
            {EFFECT_WORDS[state.effect].description}
          </span>
        </dd>
        <dt className="text-zinc-500 dark:text-zinc-400">Attempt</dt>
        <dd className="font-mono tabular-nums">{state.attempt}</dd>
        {state.status === "failed" || state.status === "retrying" ? (
          <>
            <dt className="text-zinc-500 dark:text-zinc-400">Error</dt>
            <dd className="flex flex-wrap items-center gap-2">
              {ERROR_WORDS[state.error.code]}
              <code className={tagStyles()}>{state.error.code}</code>
            </dd>
          </>
        ) : null}
      </dl>
    </div>
  );
};
