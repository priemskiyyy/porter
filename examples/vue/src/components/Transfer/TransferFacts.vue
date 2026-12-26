<script setup lang="ts">
import type { TransferState } from "@priemskiyyy/porter";
import { computed } from "vue";

import {
  ANSWER_WORDS,
  FACT_WORDS,
} from "example-shared/formatting/constants/factWords";
import { getTransferFacts } from "example-shared/formatting/getTransferFacts";
import { ANSWER_ICONS } from "example-shared/ui/constants/icons";
import { ANSWER_TONES } from "example-shared/ui/constants/tones";
import ToneBadge from "src/components/Badge/ToneBadge.vue";
import BaseIcon from "src/components/BaseIcon/BaseIcon.vue";

type Fact = keyof ReturnType<typeof getTransferFacts>;

const FACTS: Fact[] = ["sent", "stored", "confirmed"];

const props = defineProps<{ state: TransferState }>();

const answers = computed(() => getTransferFacts(props.state));
</script>

<template>
  <ol
    aria-label="Transfer facts"
    class="flex flex-col divide-y divide-zinc-200/70 dark:divide-zinc-800"
  >
    <li
      v-for="(fact, index) in FACTS"
      :key="fact"
      :aria-label="FACT_WORDS[fact].label"
      class="flex items-start gap-3 py-3"
    >
      <span
        aria-hidden="true"
        class="flex size-6 shrink-0 items-center justify-center rounded-full bg-zinc-100 font-mono text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
      >
        {{ index + 1 }}
      </span>
      <span class="flex min-w-0 flex-1 flex-col gap-0.5">
        <span class="text-sm font-medium">{{ FACT_WORDS[fact].label }}</span>
        <span class="text-sm text-zinc-500 dark:text-zinc-400">
          {{ FACT_WORDS[fact].description }}
        </span>
      </span>
      <ToneBadge :tone="ANSWER_TONES[answers[fact]]">
        <BaseIcon :src="ANSWER_ICONS[answers[fact]]" size="xsmall" />
        {{ ANSWER_WORDS[answers[fact]] }}
      </ToneBadge>
    </li>
  </ol>
</template>
