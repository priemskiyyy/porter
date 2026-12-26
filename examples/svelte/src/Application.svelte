<script lang="ts">
  import { PorterProvider } from "@priemskiyyy/porter-svelte";
  import type { ParcelRuntime } from "example-shared/runtime/types/ParcelRuntime";
  import { SHOW_DEVTOOLS } from "example-shared/ui/constants/devtools";
  import { PAGE_CLASS_NAME } from "example-shared/ui/styles/pageStyles";
  import Devtools from "src/components/Devtools/Devtools.svelte";
  import Header from "src/components/Header/Header.svelte";
  import ParcelApp from "src/components/Parcel/ParcelApp.svelte";
  import LatestTransferPanel from "src/components/Transfer/LatestTransferPanel.svelte";

  type Props = { runtime: ParcelRuntime };

  let { runtime }: Props = $props();
</script>

<PorterProvider porter={runtime.porter}>
  <Header />
  <main class={["flex flex-col gap-6 py-8", PAGE_CLASS_NAME]}>
    <div class="flex max-w-3xl flex-col gap-2">
      <h2 class="text-2xl font-semibold tracking-tight sm:text-3xl">
        Parcel on Svelte
      </h2>
      <p class="text-base text-zinc-600 dark:text-zinc-400">
        The studio inbox from the React example, written with Svelte runes.
        Upload a sample file, cancel one halfway or send the same one twice, and
        the latest transfer shows what left the page, what the bucket kept and
        what Parcel confirmed.
      </p>
    </div>
    <div class="grid items-start gap-4 lg:grid-cols-2">
      <ParcelApp server={runtime.server} />
      <LatestTransferPanel />
    </div>
  </main>
  {#if SHOW_DEVTOOLS}
    <Devtools />
  {/if}
</PorterProvider>
