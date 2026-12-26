<script lang="ts">
  import type { WriteMode } from "@priemskiyyy/porter";
  import type { ParcelServer } from "example-shared/backend/types/ParcelServer";
  import { ICONS } from "example-shared/ui/constants/icons";
  import { CARD_CLASS_NAME } from "example-shared/ui/styles/cardStyles";
  import { tagStyles } from "example-shared/ui/styles/tagStyles";
  import BaseIcon from "src/components/BaseIcon/BaseIcon.svelte";
  import ModeSwitch from "src/components/Parcel/ModeSwitch.svelte";
  import SampleList from "src/components/Parcel/SampleList.svelte";
  import SharedFiles from "src/components/Parcel/SharedFiles.svelte";
  import StatusBar from "src/components/Parcel/StatusBar.svelte";
  import TransferList from "src/components/Parcel/TransferList.svelte";

  type Props = { server: ParcelServer };

  let { server }: Props = $props();

  let mode = $state<WriteMode>("create");

  const handleModeSelect = (next: WriteMode) => {
    mode = next;
  };
</script>

<section
  aria-label="Parcel"
  class={["min-w-0 overflow-hidden", CARD_CLASS_NAME]}
>
  <header
    class="flex flex-wrap items-center gap-3 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800"
  >
    <span class="flex items-center gap-2 text-sm font-semibold">
      Studio inbox
      <code class={tagStyles()}>inbox</code>
    </span>
    <div class="ml-auto">
      <ModeSwitch {mode} onModeSelect={handleModeSelect} />
    </div>
  </header>
  <p
    class="flex items-center gap-2 border-b border-teal-200/70 bg-teal-50/80 px-4 py-2 text-sm text-teal-900 dark:border-teal-900/40 dark:bg-teal-950/30 dark:text-teal-200"
  >
    <BaseIcon src={ICONS.hardDrives} size="regular" />
    A create is refused by the bucket when the file is already there. An upsert replaces
    it.
  </p>
  <SampleList {mode} />
  <TransferList />
  <SharedFiles {server} />
  <StatusBar />
</section>
