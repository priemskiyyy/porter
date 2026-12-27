<script lang="ts">
  import type { Transfer } from "@priemskiyyy/porter";
  import { useTransfer } from "@priemskiyyy/porter-svelte";
  import { EFFECT_WORDS } from "example-shared/formatting/constants/effectWords";
  import { ERROR_WORDS } from "example-shared/formatting/constants/errorWords";
  import { formatFileName } from "example-shared/formatting/formatFileName";
  import { formatProgress } from "example-shared/formatting/formatProgress";
  import { formatTransferStatus } from "example-shared/formatting/formatTransferStatus";
  import { getTransferFacts } from "example-shared/formatting/getTransferFacts";
  import { STATUS_TONES } from "example-shared/ui/constants/tones";
  import {
    FIELD_LABEL_CLASS_NAME,
    FIELD_VALUE_CLASS_NAME,
  } from "example-shared/ui/styles/fieldStyles";
  import { noticeStyles } from "example-shared/ui/styles/noticeStyles";
  import { tagStyles } from "example-shared/ui/styles/tagStyles";
  import EffectBadge from "src/components/Badge/EffectBadge.svelte";
  import TransferStatusBadge from "src/components/Badge/TransferStatusBadge.svelte";
  import FactRow from "src/components/Transfer/FactRow.svelte";

  type Props = { transfer: Transfer };

  let { transfer }: Props = $props();

  const state = useTransfer(() => transfer);
</script>

{#if state.current !== null}
  {const current = $derived(state.current)}
  {const answers = $derived(getTransferFacts(current))}
  <div
    class="-m-2 flex animate-flash flex-col gap-4 rounded-xl p-2 motion-reduce:animate-none"
  >
    <div class="flex flex-col gap-1">
      <div class="flex flex-wrap items-center gap-2">
        <p class="min-w-0 truncate text-lg font-semibold tracking-tight">
          {formatFileName(transfer.key)}
        </p>
        <TransferStatusBadge status={current.status} />
      </div>
      <p class="text-sm text-zinc-500 dark:text-zinc-400">
        The {transfer.storage.name} storage
        {#if current.status === "running"}
          · {formatTransferStatus(current)}
        {/if}
      </p>
    </div>
    <ul
      aria-label="Facts"
      class="flex flex-col divide-y divide-zinc-200/70 dark:divide-zinc-800"
    >
      <FactRow
        fact="sent"
        answer={answers.sent}
        detail={formatProgress(current.progress)}
      />
      <FactRow fact="stored" answer={answers.stored} />
      <FactRow fact="confirmed" answer={answers.confirmed} />
    </ul>
    <dl class="grid grid-cols-2 gap-4">
      <div class="flex flex-col items-start gap-1.5">
        <dt class={FIELD_LABEL_CLASS_NAME}>Effect</dt>
        <dd><EffectBadge effect={current.effect} /></dd>
      </div>
      <div class="flex flex-col gap-1.5">
        <dt class={FIELD_LABEL_CLASS_NAME}>Attempt</dt>
        <dd class={FIELD_VALUE_CLASS_NAME}>{current.attempt}</dd>
      </div>
    </dl>
    <p class="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
      {EFFECT_WORDS[current.effect].description}
    </p>
    {#if current.status === "failed" || current.status === "retrying"}
      <p
        role="note"
        class={noticeStyles({ tone: STATUS_TONES[current.status] })}
      >
        <span class="flex-1">{ERROR_WORDS[current.error.code]}</span>
        <code class={tagStyles()}>{current.error.code}</code>
      </p>
    {/if}
  </div>
{/if}
