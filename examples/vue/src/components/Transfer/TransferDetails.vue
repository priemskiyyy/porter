<script setup lang="ts">
import type { Transfer } from "@priemskiyyy/porter";
import { useTransfer } from "@priemskiyyy/porter-vue";
import { computed } from "vue";

import { EFFECT_WORDS } from "example-shared/formatting/constants/effectWords";
import { ERROR_WORDS } from "example-shared/formatting/constants/errorWords";
import { formatFileName } from "example-shared/formatting/formatFileName";
import { formatProgress } from "example-shared/formatting/formatProgress";
import { STATUS_ICONS } from "example-shared/ui/constants/icons";
import { STATUS_TONES } from "example-shared/ui/constants/tones";
import {
  FIELD_LABEL_CLASS_NAME,
  FIELD_VALUE_CLASS_NAME,
} from "example-shared/ui/styles/fieldStyles";
import { noticeStyles } from "example-shared/ui/styles/noticeStyles";
import { tagStyles } from "example-shared/ui/styles/tagStyles";
import EffectBadge from "src/components/Badge/EffectBadge.vue";
import StatusBadge from "src/components/Badge/StatusBadge.vue";
import BaseIcon from "src/components/BaseIcon/BaseIcon.vue";
import TransferFacts from "src/components/Transfer/TransferFacts.vue";

// The parent keys this by the transfer, so one upload is followed for its whole life.
const props = defineProps<{ transfer: Transfer }>();

const state = useTransfer(() => props.transfer);

const error = computed(() => {
  const current = state.value;

  if (current?.status === "failed" || current?.status === "retrying") {
    return current.error;
  }

  return null;
});
</script>

<template>
  <div
    v-if="state !== null"
    class="-m-2 flex animate-flash flex-col gap-4 rounded-xl p-2 motion-reduce:animate-none"
  >
    <div class="flex flex-col gap-1">
      <div class="flex flex-wrap items-center gap-2">
        <p class="min-w-0 truncate text-lg font-semibold tracking-tight">
          {{ formatFileName(transfer.key) }}
        </p>
        <StatusBadge :state="state" />
      </div>
      <p class="text-sm text-zinc-500 dark:text-zinc-400">
        {{ transfer.storage.name }} · {{ formatProgress(state.progress) }} ·
        <span class="font-mono">transfer {{ transfer.id }}</span>
      </p>
    </div>
    <TransferFacts :state="state" />
    <dl
      class="grid gap-4 rounded-xl border border-zinc-200 p-4 sm:grid-cols-[1fr_auto] dark:border-zinc-800"
    >
      <div class="flex min-w-0 flex-col gap-1.5">
        <dt :class="FIELD_LABEL_CLASS_NAME">Effect</dt>
        <dd class="flex flex-col items-start gap-1.5">
          <EffectBadge :effect="state.effect" />
          <span
            class="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400"
          >
            {{ EFFECT_WORDS[state.effect].description }}
          </span>
        </dd>
      </div>
      <div class="flex flex-col gap-1.5">
        <dt :class="FIELD_LABEL_CLASS_NAME">Attempt</dt>
        <dd :class="FIELD_VALUE_CLASS_NAME">{{ state.attempt }}</dd>
      </div>
    </dl>
    <div
      v-if="error !== null"
      role="note"
      :class="noticeStyles({ tone: STATUS_TONES[state.status] })"
    >
      <span class="mt-0.5">
        <BaseIcon :src="STATUS_ICONS[state.status]" size="regular" />
      </span>
      <p class="leading-relaxed">
        {{ ERROR_WORDS[error.code] }}
        <code :class="tagStyles()">{{ error.code }}</code>
      </p>
    </div>
  </div>
</template>
