<script setup lang="ts">
import type { Transfer } from "@priemskiyyy/porter";
import { useTransfer } from "@priemskiyyy/porter-vue";
import { computed } from "vue";

import { ERROR_WORDS } from "example-shared/formatting/constants/errorWords";
import { formatFileName } from "example-shared/formatting/formatFileName";
import { formatProgress } from "example-shared/formatting/formatProgress";
import { getProgressShare } from "example-shared/formatting/getProgressShare";
import { ICONS } from "example-shared/ui/constants/icons";
import { STATUS_TONES } from "example-shared/ui/constants/tones";
import { buttonStyles } from "example-shared/ui/styles/buttonStyles";
import {
  PROGRESS_TRACK_CLASS_NAME,
  progressStyles,
} from "example-shared/ui/styles/progressStyles";
import { isTransferEnded } from "example-shared/utils/isTransferEnded";
import StatusBadge from "src/components/Badge/StatusBadge.vue";
import BaseIcon from "src/components/BaseIcon/BaseIcon.vue";

const props = defineProps<{ transfer: Transfer }>();

const state = useTransfer(() => props.transfer);
const name = computed(() => formatFileName(props.transfer.key));

const percent = computed(() => {
  if (state.value === null) {
    return 0;
  }

  return Math.round((getProgressShare(state.value.progress) ?? 0) * 100);
});
</script>

<template>
  <li
    v-if="state !== null"
    :aria-label="name"
    class="flex flex-col gap-2 px-4 py-3"
  >
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span class="flex min-w-0 flex-1 flex-col">
        <span class="truncate text-sm font-semibold">{{ name }}</span>
        <span
          class="truncate font-mono text-xs text-zinc-500 dark:text-zinc-400"
        >
          {{ formatProgress(state.progress) }} · attempt {{ state.attempt }}
        </span>
      </span>
      <StatusBadge :state="state" />
      <button
        v-if="!isTransferEnded(state)"
        type="button"
        :class="buttonStyles({ variant: 'ghost', size: 'tiny' })"
        @click="transfer.cancel"
      >
        <BaseIcon :src="ICONS.cancel" size="xsmall" />
        Cancel
        <span class="sr-only">{{ name }}</span>
      </button>
    </div>
    <div
      role="progressbar"
      :aria-label="`${name} progress`"
      aria-valuemin="0"
      aria-valuemax="100"
      :aria-valuenow="percent"
      :class="PROGRESS_TRACK_CLASS_NAME"
    >
      <div
        :class="progressStyles({ tone: STATUS_TONES[state.status] })"
        :style="{ width: `${percent}%` }"
      />
    </div>
    <p
      v-if="state.status === 'failed' || state.status === 'retrying'"
      class="text-xs"
      :class="
        state.status === 'failed'
          ? 'text-rose-700 dark:text-rose-300'
          : 'text-amber-800 dark:text-amber-300'
      "
    >
      {{ ERROR_WORDS[state.error.code] }}
    </p>
  </li>
</template>
