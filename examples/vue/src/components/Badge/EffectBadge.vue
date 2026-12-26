<script setup lang="ts">
import type { DestinationEffect } from "@priemskiyyy/porter";

import { EFFECT_WORDS } from "example-shared/formatting/constants/effectWords";
import { EFFECT_ICONS } from "example-shared/ui/constants/icons";
import { EFFECT_TONES } from "example-shared/ui/constants/tones";
import ToneBadge from "src/components/Badge/ToneBadge.vue";
import BaseIcon from "src/components/BaseIcon/BaseIcon.vue";

defineProps<{ effect: DestinationEffect }>();
</script>

<template>
  <ToneBadge :tone="EFFECT_TONES[effect]">
    <BaseIcon :src="EFFECT_ICONS[effect]" size="xsmall" />
    {{ EFFECT_WORDS[effect].label }}
  </ToneBadge>
</template>
