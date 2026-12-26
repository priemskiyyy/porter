<script setup lang="ts">
import { source } from "@priemskiyyy/porter";
import type { WriteMode } from "@priemskiyyy/porter";
import { usePorter } from "@priemskiyyy/porter-vue";

import { MODE_WORDS } from "example-shared/formatting/constants/modeWords";
import { formatBytes } from "example-shared/formatting/formatBytes";
import {
  ACCEPTED_CONTENT_TYPES,
  MAXIMUM_FILE_SIZE,
} from "example-shared/parcel/constants/limits";
import { SAMPLE_FILES } from "example-shared/parcel/constants/samples";
import { createSampleFile } from "example-shared/parcel/createSampleFile";
import type { SampleFile } from "example-shared/parcel/types/SampleFile";
import { ICONS } from "example-shared/ui/constants/icons";
import { buttonStyles } from "example-shared/ui/styles/buttonStyles";
import BaseIcon from "src/components/BaseIcon/BaseIcon.vue";

const props = defineProps<{ mode: WriteMode }>();

const porter = usePorter();

const handleUploadClick = (sample: SampleFile) => {
  porter.value
    .storage("inbox")
    .file(sample.name)
    .write(source.blob(createSampleFile(sample)), {
      mode: props.mode,
      validation: {
        size: { maximum: MAXIMUM_FILE_SIZE },
        contentTypes: ACCEPTED_CONTENT_TYPES,
      },
    });
};
</script>

<template>
  <div class="flex flex-col">
    <div
      class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-4 pt-3"
    >
      <h3 class="text-sm font-semibold">Sample files</h3>
      <p class="text-xs text-zinc-500 dark:text-zinc-400">
        {{ MODE_WORDS[mode].hint }}
      </p>
    </div>
    <ul
      aria-label="Sample files"
      class="flex flex-col divide-y divide-zinc-200/70 dark:divide-zinc-800"
    >
      <li
        v-for="sample in SAMPLE_FILES"
        :key="sample.name"
        class="flex items-center gap-3 px-4 py-2.5"
      >
        <span class="text-zinc-400">
          <BaseIcon :src="ICONS.file" size="large" />
        </span>
        <span class="flex min-w-0 flex-1 flex-col">
          <span class="truncate text-sm font-semibold">{{ sample.name }}</span>
          <span
            class="truncate font-mono text-xs text-zinc-500 dark:text-zinc-400"
          >
            {{ formatBytes(sample.size) }} · {{ sample.contentType }}
          </span>
        </span>
        <button
          type="button"
          :class="buttonStyles({ size: 'small' })"
          @click="handleUploadClick(sample)"
        >
          <BaseIcon :src="ICONS.cloudArrowUp" size="small" />
          Upload
          <span class="sr-only">{{ sample.name }}</span>
        </button>
      </li>
    </ul>
  </div>
</template>
