<script setup lang="ts">
import { ICONS } from "example-shared/ui/constants/icons";
import { buttonStyles } from "example-shared/ui/styles/buttonStyles";
import { PAGE_CLASS_NAME } from "example-shared/ui/styles/pageStyles";
import PorterStatusBadge from "src/components/Badge/PorterStatusBadge.vue";
import ToneBadge from "src/components/Badge/ToneBadge.vue";
import BaseIcon from "src/components/BaseIcon/BaseIcon.vue";
import IconTile from "src/components/IconTile/IconTile.vue";

// Nothing outlives the page, so reloading it is a complete reset.
const handleResetClick = () => {
  window.location.reload();
};
</script>

<template>
  <header
    class="sticky top-0 z-20 border-b border-zinc-200/70 bg-zinc-50/80 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/70"
  >
    <div
      class="flex flex-wrap items-center gap-x-4 gap-y-2 py-3"
      :class="PAGE_CLASS_NAME"
    >
      <div class="mr-auto flex min-w-0 items-center gap-2">
        <IconTile :src="ICONS.cloudArrowUp" size="small" />
        <h1 class="text-lg font-semibold">Parcel</h1>
        <PorterStatusBadge />
        <ToneBadge tone="neutral">Vue</ToneBadge>
      </div>
      <button
        type="button"
        :class="buttonStyles({ variant: 'ghost', size: 'small' })"
        @click="handleResetClick"
      >
        <BaseIcon :src="ICONS.retry" size="small" />
        Reset demo
      </button>
    </div>
  </header>
</template>
