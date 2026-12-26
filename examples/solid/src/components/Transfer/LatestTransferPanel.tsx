import type { Transfer } from "@priemskiyyy/porter";
import { useTransfer, useTransfers } from "@priemskiyyy/porter-solid";
import { Show } from "solid-js";
import type { Component } from "solid-js";

import { EFFECT_WORDS } from "example-shared/formatting/constants/effectWords";
import { ERROR_WORDS } from "example-shared/formatting/constants/errorWords";
import { formatFileName } from "example-shared/formatting/formatFileName";
import { formatProgress } from "example-shared/formatting/formatProgress";
import {
  EFFECT_ICONS,
  ICONS,
  STATUS_ICONS,
} from "example-shared/ui/constants/icons";
import { EFFECT_TONES, STATUS_TONES } from "example-shared/ui/constants/tones";
import { CARD_CLASS_NAME } from "example-shared/ui/styles/cardStyles";
import { noticeStyles } from "example-shared/ui/styles/noticeStyles";
import { tagStyles } from "example-shared/ui/styles/tagStyles";
import { BaseIcon } from "src/components/BaseIcon/BaseIcon";
import { EmptyState } from "src/components/EmptyState/EmptyState";
import { IconTile } from "src/components/IconTile/IconTile";
import { TransferFactRow } from "src/components/Transfer/TransferFactRow";
import { TransferProgressBar } from "src/components/Transfer/TransferProgressBar";
import { TransferStatusBadge } from "src/components/Transfer/TransferStatusBadge";

type LatestTransferProps = { transfer: Transfer };

const LatestTransfer: Component<LatestTransferProps> = (props) => {
  const state = useTransfer(() => props.transfer);

  const error = () => {
    const current = state();

    if (current?.status === "failed" || current?.status === "retrying") {
      return current.error;
    }

    return null;
  };

  return (
    <Show when={state()}>
      {(current) => (
        <div class="-m-2 flex animate-flash flex-col gap-4 rounded-xl p-2 motion-reduce:animate-none">
          <div class="flex flex-col gap-1">
            <div class="flex flex-wrap items-center gap-2">
              <p class="min-w-0 truncate text-lg font-semibold tracking-tight">
                {formatFileName(props.transfer.key)}
              </p>
              <TransferStatusBadge state={current()} />
            </div>
            <p class="text-sm text-zinc-500 dark:text-zinc-400">
              Attempt {current().attempt} · {formatProgress(current().progress)}{" "}
              · <span class="font-mono">#{props.transfer.id}</span>
            </p>
          </div>
          <TransferProgressBar label="Upload progress" state={current()} />
          <Show when={error()}>
            {(reason) => (
              <div
                role="note"
                class={noticeStyles({ tone: STATUS_TONES[current().status] })}
              >
                <BaseIcon
                  src={STATUS_ICONS[current().status]}
                  size="large"
                  class="mt-0.5 text-zinc-500 dark:text-zinc-400"
                />
                <p class="leading-relaxed text-zinc-700 dark:text-zinc-300">
                  {ERROR_WORDS[reason().code]}{" "}
                  <code class={tagStyles()}>{reason().code}</code>
                </p>
              </div>
            )}
          </Show>
          <ul
            aria-label="Transfer facts"
            class="flex flex-col divide-y divide-zinc-200/70 dark:divide-zinc-800"
          >
            <TransferFactRow fact="sent" state={current()} />
            <TransferFactRow fact="stored" state={current()} />
            <TransferFactRow fact="confirmed" state={current()} />
          </ul>
          <div
            role="note"
            aria-label="Effect"
            class={noticeStyles({ tone: EFFECT_TONES[current().effect] })}
          >
            <BaseIcon
              src={EFFECT_ICONS[current().effect]}
              size="large"
              class="mt-0.5 text-zinc-500 dark:text-zinc-400"
            />
            <div class="flex min-w-0 flex-col gap-1">
              <p class="flex flex-wrap items-center gap-2 font-semibold">
                {EFFECT_WORDS[current().effect].label}
                <code class={tagStyles()}>effect: {current().effect}</code>
              </p>
              <p class="leading-relaxed text-zinc-600 dark:text-zinc-400">
                {EFFECT_WORDS[current().effect].description}
              </p>
            </div>
          </div>
        </div>
      )}
    </Show>
  );
};

export const LatestTransferPanel: Component = () => {
  const transfers = useTransfers();
  const latest = () => transfers().at(-1) ?? null;

  return (
    <section
      aria-label="Latest transfer"
      class={`flex min-w-0 flex-col gap-4 p-5 ${CARD_CLASS_NAME}`}
    >
      <header class="flex flex-col gap-1.5">
        <div class="flex flex-wrap items-center gap-2">
          <IconTile src={ICONS.broadcast} />
          <h3 class="text-base font-semibold tracking-tight text-zinc-800 dark:text-zinc-200">
            Latest transfer
          </h3>
        </div>
        <p class="text-sm text-zinc-500 dark:text-zinc-400">
          What the last upload did: whether its bytes were sent, whether the
          bucket stored them and whether Parcel confirmed them, each on its own.
        </p>
      </header>
      {/* Keyed by the transfer, so each new upload mounts afresh and flashes. */}
      <Show
        when={latest()}
        keyed
        fallback={
          <EmptyState
            icon={ICONS.cloudArrowUp}
            title="Nothing uploaded yet"
            description="Upload a sample file in Parcel, and its transfer lands here."
          />
        }
      >
        {(transfer) => <LatestTransfer transfer={transfer} />}
      </Show>
    </section>
  );
};
