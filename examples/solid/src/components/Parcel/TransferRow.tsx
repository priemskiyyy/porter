import type { Transfer } from "@priemskiyyy/porter";
import { useTransfer } from "@priemskiyyy/porter-solid";
import { Show } from "solid-js";
import type { Component } from "solid-js";

import { formatFileName } from "example-shared/formatting/formatFileName";
import { formatProgress } from "example-shared/formatting/formatProgress";
import { ICONS } from "example-shared/ui/constants/icons";
import { isTransferEnded } from "example-shared/utils/isTransferEnded";
import { buttonStyles } from "example-shared/ui/styles/buttonStyles";
import { BaseIcon } from "src/components/BaseIcon/BaseIcon";
import { TransferProgressBar } from "src/components/Transfer/TransferProgressBar";
import { TransferStatusBadge } from "src/components/Transfer/TransferStatusBadge";

type TransferRowProps = { transfer: Transfer };

export const TransferRow: Component<TransferRowProps> = (props) => {
  const state = useTransfer(() => props.transfer);
  const name = () => formatFileName(props.transfer.key);

  const handleCancelPress = () => {
    props.transfer.cancel();
  };

  return (
    <li aria-label={name()} class="flex flex-col gap-2 px-4 py-3">
      <Show when={state()}>
        {(current) => (
          <>
            <div class="flex min-h-7 items-center gap-3">
              <span class="min-w-0 flex-1 truncate text-sm font-semibold">
                {name()}
              </span>
              <Show when={!isTransferEnded(current())}>
                <button
                  type="button"
                  aria-label={`Cancel ${name()}`}
                  onClick={handleCancelPress}
                  class={buttonStyles({ size: "tiny" })}
                >
                  <BaseIcon src={ICONS.cancel} size="xsmall" />
                  Cancel
                </button>
              </Show>
            </div>
            <TransferProgressBar
              label={`${name()} progress`}
              state={current()}
            />
            <div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <TransferStatusBadge state={current()} />
              <span class="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                {formatProgress(current().progress)}
              </span>
            </div>
          </>
        )}
      </Show>
    </li>
  );
};
