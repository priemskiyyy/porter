<script setup lang="ts">
import type { ParcelServer } from "example-shared/backend/types/ParcelServer";
import { formatBytes } from "example-shared/formatting/formatBytes";
import { ICONS } from "example-shared/ui/constants/icons";
import BaseIcon from "src/components/BaseIcon/BaseIcon.vue";
import EmptyState from "src/components/EmptyState/EmptyState.vue";
import { useExternalStore } from "src/composables/useExternalStore";

const props = defineProps<{ server: ParcelServer }>();

// What Parcel's own server confirmed, which is not Porter's to report.
const files = useExternalStore(props.server.files);
</script>

<template>
  <div
    class="flex flex-col gap-3 border-t border-zinc-200 p-4 dark:border-zinc-800"
  >
    <div
      class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5"
    >
      <h3 class="text-sm font-semibold">Shared with the studio</h3>
      <p class="text-xs text-zinc-500 dark:text-zinc-400">
        Only what Parcel's server confirmed.
      </p>
    </div>
    <EmptyState
      v-if="files.length === 0"
      :icon="ICONS.tray"
      title="Nothing shared yet"
      description="A file lands here once Parcel's server confirms the bucket kept it."
    />
    <ul
      v-else
      aria-label="Shared files"
      class="flex flex-col divide-y divide-zinc-200/70 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800"
    >
      <li
        v-for="file in files"
        :key="file.key"
        class="flex items-center gap-3 px-3 py-2"
      >
        <span class="text-teal-600 dark:text-teal-400">
          <BaseIcon :src="ICONS.file" size="regular" />
        </span>
        <span class="min-w-0 flex-1 truncate text-sm font-medium">
          {{ file.name }}
        </span>
        <span
          class="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums"
        >
          {{ formatBytes(file.size) }}
        </span>
      </li>
    </ul>
  </div>
</template>
