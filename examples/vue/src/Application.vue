<script setup lang="ts">
import { PorterDevtools } from "@priemskiyyy/porter-devtools/vue";
import { PorterProvider } from "@priemskiyyy/porter-vue";

import type { ParcelRuntime } from "example-shared/runtime/types/ParcelRuntime";
import { SHOW_DEVTOOLS } from "example-shared/ui/constants/devtools";
import { PAGE_CLASS_NAME } from "example-shared/ui/styles/pageStyles";
import PageHeader from "src/components/PageHeader/PageHeader.vue";
import ParcelApp from "src/components/Parcel/ParcelApp.vue";
import LatestTransferPanel from "src/components/Transfer/LatestTransferPanel.vue";

defineProps<{ runtime: ParcelRuntime }>();
</script>

<template>
  <PorterProvider :porter="runtime.porter">
    <PageHeader />
    <main class="flex flex-col gap-6 py-8" :class="PAGE_CLASS_NAME">
      <div class="flex max-w-3xl flex-col gap-2">
        <h2 class="text-2xl font-semibold tracking-tight sm:text-3xl">
          Parcel on Vue
        </h2>
        <p class="text-base text-zinc-600 dark:text-zinc-400">
          The studio's inbox from the React example, written with Vue
          composables. Upload a sample file with create or upsert, cancel it
          midway, and the latest transfer keeps its three facts apart: the bytes
          sent, the bucket's commit and Parcel's confirmation.
        </p>
      </div>
      <div class="grid items-start gap-4 lg:grid-cols-2">
        <ParcelApp :server="runtime.server" />
        <LatestTransferPanel />
      </div>
    </main>
    <PorterDevtools v-if="SHOW_DEVTOOLS" />
  </PorterProvider>
</template>
