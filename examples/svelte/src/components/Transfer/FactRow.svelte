<script lang="ts">
  import {
    ANSWER_WORDS,
    FACT_WORDS,
  } from "example-shared/formatting/constants/factWords";
  import type { FactAnswer } from "example-shared/types/FactAnswer";
  import { ANSWER_ICONS } from "example-shared/ui/constants/icons";
  import { ANSWER_TONES } from "example-shared/ui/constants/tones";
  import Badge from "src/components/Badge/Badge.svelte";
  import BaseIcon from "src/components/BaseIcon/BaseIcon.svelte";

  type Props = {
    fact: keyof typeof FACT_WORDS;
    answer: FactAnswer;
    detail?: string | undefined;
  };

  let { fact, answer, detail }: Props = $props();
</script>

<li aria-label={FACT_WORDS[fact].label} class="flex items-center gap-3 py-2.5">
  <span class="flex min-w-0 flex-1 flex-col">
    <span class="text-sm font-medium">{FACT_WORDS[fact].label}</span>
    {#if detail !== undefined}
      <span
        class="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums"
      >
        {detail}
      </span>
    {/if}
  </span>
  <Badge tone={ANSWER_TONES[answer]}>
    <BaseIcon src={ANSWER_ICONS[answer]} size="xsmall" />
    {ANSWER_WORDS[answer]}
  </Badge>
</li>
