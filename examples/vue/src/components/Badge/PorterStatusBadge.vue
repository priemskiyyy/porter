<script setup lang="ts">
import { useDiagnostics } from "@priemskiyyy/porter-vue";
import { computed } from "vue";

import { PORTER_STATE_WORDS } from "example-shared/formatting/constants/porterStateWords";
import { PORTER_STATE_TONES } from "example-shared/ui/constants/tones";
import { dotStyles } from "example-shared/ui/styles/dotStyles";
import ToneBadge from "src/components/Badge/ToneBadge.vue";

const diagnostics = useDiagnostics();
const tone = computed(() => PORTER_STATE_TONES[diagnostics.value.state]);
</script>

<template>
  <ToneBadge :tone="tone">
    <span aria-hidden="true" :class="dotStyles({ tone })" />
    {{ PORTER_STATE_WORDS[diagnostics.state] }}
  </ToneBadge>
</template>
