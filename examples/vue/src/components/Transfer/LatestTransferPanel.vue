<script setup lang="ts">
import { useTransfers } from "@priemskiyyy/porter-vue";
import { computed } from "vue";

import { ICONS } from "example-shared/ui/constants/icons";
import { CARD_CLASS_NAME } from "example-shared/ui/styles/cardStyles";
import EmptyState from "src/components/EmptyState/EmptyState.vue";
import IconTile from "src/components/IconTile/IconTile.vue";
import TransferDetails from "src/components/Transfer/TransferDetails.vue";

const transfers = useTransfers();

// Porter lists transfers in the order they were written, so the latest is the last.
const latest = computed(() => transfers.value.at(-1) ?? null);
</script>

<template>
  <section
    aria-label="Latest transfer"
    class="flex h-full min-w-0 flex-col gap-4 p-5"
    :class="CARD_CLASS_NAME"
  >
    <header class="flex flex-col gap-1.5">
      <div class="flex flex-wrap items-center gap-2">
        <IconTile :src="ICONS.pulse" size="small" />
        <h3
          class="text-base font-semibold tracking-tight text-zinc-800 dark:text-zinc-200"
        >
          Latest transfer
        </h3>
      </div>
      <p class="text-sm text-zinc-500 dark:text-zinc-400">
        The last file you uploaded, and three facts Porter never reports as one
        another.
      </p>
    </header>
    <EmptyState
      v-if="latest === null"
      :icon="ICONS.cloudArrowUp"
      title="Nothing uploaded yet"
      description="Upload a sample file from the inbox. Its transfer lands here, with what it did to the bucket."
    />
    <TransferDetails v-else :key="latest.id" :transfer="latest" />
  </section>
</template>
