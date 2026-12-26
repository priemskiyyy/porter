<script setup lang="ts">
import type { IconSize } from "example-shared/ui/types/IconSize";
import BaseIcon from "src/components/BaseIcon/BaseIcon.vue";

type TileSize = "regular" | "small";

const ICON_SIZES: Record<TileSize, IconSize> = {
  regular: "large",
  small: "regular",
};

const TILE_SIZES: Record<TileSize, string> = {
  regular: "size-9 rounded-xl",
  small: "size-8 rounded-lg",
};

defineProps<{ src: string; size: TileSize }>();
</script>

<template>
  <span
    aria-hidden="true"
    class="inline-flex shrink-0 items-center justify-center bg-teal-100 text-teal-700 dark:bg-teal-900/50 dark:text-teal-300"
    :class="TILE_SIZES[size]"
  >
    <BaseIcon :src="src" :size="ICON_SIZES[size]" />
  </span>
</template>
