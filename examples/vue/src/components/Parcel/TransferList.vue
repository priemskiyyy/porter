<script setup lang="ts">
import { useTransfers } from "@priemskiyyy/porter-vue";
import { computed } from "vue";

import TransferRow from "src/components/Parcel/TransferRow.vue";

const transfers = useTransfers();

// Porter lists transfers in the order they were written; an inbox shows the newest first.
const newestFirst = computed(() => [...transfers.value].reverse());
</script>

<template>
  <div
    v-if="newestFirst.length > 0"
    class="flex flex-col border-t border-zinc-200 dark:border-zinc-800"
  >
    <div
      class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-4 pt-3"
    >
      <h3 class="text-sm font-semibold">Transfers</h3>
      <p class="text-xs text-zinc-500 dark:text-zinc-400">
        Cancel one while it runs.
      </p>
    </div>
    <ul
      aria-label="Transfers"
      class="flex flex-col divide-y divide-zinc-200/70 dark:divide-zinc-800"
    >
      <TransferRow
        v-for="transfer in newestFirst"
        :key="transfer.id"
        :transfer="transfer"
      />
    </ul>
  </div>
</template>
