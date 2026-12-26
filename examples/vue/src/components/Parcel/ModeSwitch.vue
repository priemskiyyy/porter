<script setup lang="ts">
import type { WriteMode } from "@priemskiyyy/porter";

import { MODE_WORDS } from "example-shared/formatting/constants/modeWords";
import { WRITE_MODES } from "example-shared/parcel/constants/modes";
import { segmentStyles } from "example-shared/ui/styles/segmentStyles";

defineProps<{ mode: WriteMode }>();

const emit = defineEmits<{ select: [mode: WriteMode] }>();
</script>

<template>
  <div
    role="group"
    aria-label="Write mode"
    class="inline-flex max-w-full items-center rounded-lg bg-zinc-200/70 p-1 dark:bg-zinc-800"
  >
    <button
      v-for="option in WRITE_MODES"
      :key="option"
      type="button"
      :aria-pressed="option === mode"
      :class="segmentStyles({ selected: option === mode })"
      @click="emit('select', option)"
    >
      {{ MODE_WORDS[option].label }}
    </button>
  </div>
</template>
