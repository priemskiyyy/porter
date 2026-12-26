<script setup lang="ts">
import type { TransferState } from "@priemskiyyy/porter";

import { formatTransferStatus } from "example-shared/formatting/formatTransferStatus";
import { STATUS_ICONS } from "example-shared/ui/constants/icons";
import { STATUS_TONES } from "example-shared/ui/constants/tones";
import ToneBadge from "src/components/Badge/ToneBadge.vue";
import BaseIcon from "src/components/BaseIcon/BaseIcon.vue";

defineProps<{ state: TransferState }>();
</script>

<template>
  <ToneBadge :tone="STATUS_TONES[state.status]">
    <BaseIcon
      :src="STATUS_ICONS[state.status]"
      size="xsmall"
      :class="{
        'animate-spin motion-reduce:animate-none': state.status === 'running',
      }"
    />
    {{ formatTransferStatus(state) }}
  </ToneBadge>
</template>
