<script setup lang="ts">
import type { WriteMode } from "@priemskiyyy/porter";
import { ref } from "vue";

import type { ParcelServer } from "example-shared/backend/types/ParcelServer";
import { ICONS } from "example-shared/ui/constants/icons";
import { CARD_CLASS_NAME } from "example-shared/ui/styles/cardStyles";
import BaseIcon from "src/components/BaseIcon/BaseIcon.vue";
import ModeSwitch from "src/components/Parcel/ModeSwitch.vue";
import SamplePicker from "src/components/Parcel/SamplePicker.vue";
import SharedFileList from "src/components/Parcel/SharedFileList.vue";
import StatusBar from "src/components/Parcel/StatusBar.vue";
import TransferList from "src/components/Parcel/TransferList.vue";

defineProps<{ server: ParcelServer }>();

const mode = ref<WriteMode>("create");
</script>

<template>
  <section
    aria-label="Parcel"
    class="min-w-0 overflow-hidden"
    :class="CARD_CLASS_NAME"
  >
    <header
      class="flex flex-wrap items-center gap-3 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800"
    >
      <span class="text-sm font-semibold">
        Studio inbox
        <span
          class="font-normal text-zinc-500 dark:text-zinc-400"
          v-text="'· storage inbox'"
        />
      </span>
      <div class="ml-auto">
        <ModeSwitch :mode="mode" @select="mode = $event" />
      </div>
    </header>
    <p
      class="flex items-center gap-2 border-b border-teal-200/70 bg-teal-50/80 px-4 py-2 text-sm text-teal-900 dark:border-teal-900/40 dark:bg-teal-950/30 dark:text-teal-200"
    >
      <BaseIcon :src="ICONS.hardDrives" size="regular" />
      The bucket and Parcel's server run inside this page. Nothing leaves it.
    </p>
    <SamplePicker :mode="mode" />
    <TransferList />
    <SharedFileList :server="server" />
    <StatusBar />
  </section>
</template>
