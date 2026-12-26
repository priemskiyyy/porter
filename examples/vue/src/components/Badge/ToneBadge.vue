<script setup lang="ts">
import type { Tone } from "example-shared/types/Tone";
import { badgeStyles } from "example-shared/ui/styles/badgeStyles";

defineProps<{ tone: Tone }>();
</script>

<template>
  <span :class="badgeStyles({ tone })"><slot /></span>
</template>
