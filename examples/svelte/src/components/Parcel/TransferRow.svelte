<script lang="ts">
  import type { Transfer } from "@priemskiyyy/porter";
  import { useTransfer } from "@priemskiyyy/porter-svelte";
  import { ERROR_WORDS } from "example-shared/formatting/constants/errorWords";
  import { formatFileName } from "example-shared/formatting/formatFileName";
  import { formatProgress } from "example-shared/formatting/formatProgress";
  import { formatTransferStatus } from "example-shared/formatting/formatTransferStatus";
  import { getProgressShare } from "example-shared/formatting/getProgressShare";
  import { ICONS } from "example-shared/ui/constants/icons";
  import { STATUS_TONES } from "example-shared/ui/constants/tones";
  import { buttonStyles } from "example-shared/ui/styles/buttonStyles";
  import {
    PROGRESS_TRACK_CLASS_NAME,
    progressStyles,
  } from "example-shared/ui/styles/progressStyles";
  import { isTransferEnded } from "example-shared/utils/isTransferEnded";
  import TransferStatusBadge from "src/components/Badge/TransferStatusBadge.svelte";
  import BaseIcon from "src/components/BaseIcon/BaseIcon.svelte";

  type Props = { transfer: Transfer };

  let { transfer }: Props = $props();

  const state = useTransfer(() => transfer);
  const name = $derived(formatFileName(transfer.key));

  const handleCancelPress = () => {
    transfer.cancel();
  };
</script>

<li aria-label={name} class="flex flex-col gap-2 px-4 py-3">
  {#if state.current !== null}
    {const current = $derived(state.current)}
    {const share = $derived(getProgressShare(current.progress) ?? 0)}
    <div class="flex items-center gap-3">
      <span class="min-w-0 flex-1 truncate text-sm font-semibold">{name}</span>
      <TransferStatusBadge status={current.status} />
      {#if !isTransferEnded(current)}
        <button
          type="button"
          aria-label={`Cancel ${name}`}
          onclick={handleCancelPress}
          class={buttonStyles({ variant: "ghost", size: "tiny" })}
        >
          <BaseIcon src={ICONS.cancel} size="xsmall" />
          Cancel
        </button>
      {/if}
    </div>
    <div
      role="progressbar"
      aria-label={`${name} sent`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(share * 100)}
      class={PROGRESS_TRACK_CLASS_NAME}
    >
      <div
        class={progressStyles({ tone: STATUS_TONES[current.status] })}
        style:width={`${share * 100}%`}
      ></div>
    </div>
    <p
      class="flex flex-wrap justify-between gap-x-3 text-xs text-zinc-500 dark:text-zinc-400"
    >
      <span>
        {#if current.status === "running"}
          {formatTransferStatus(current)}
        {:else if current.status === "failed" || current.status === "retrying"}
          {ERROR_WORDS[current.error.code]}
        {/if}
      </span>
      <span class="ml-auto font-mono tabular-nums">
        {formatProgress(current.progress)}
      </span>
    </p>
  {/if}
</li>
