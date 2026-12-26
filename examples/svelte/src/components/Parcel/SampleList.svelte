<script lang="ts">
  import type { WriteMode } from "@priemskiyyy/porter";
  import { SAMPLE_FILES } from "example-shared/parcel/constants/samples";
  import SampleRow from "src/components/Parcel/SampleRow.svelte";

  type Props = { mode: WriteMode };

  let { mode }: Props = $props();
</script>

<div class="flex flex-col">
  <div
    class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-4 pt-3"
  >
    <h3 class="text-sm font-semibold">Sample files</h3>
    <p class="text-xs text-zinc-500 dark:text-zinc-400">
      Pick one to send it to the inbox.
    </p>
  </div>
  <ul
    aria-label="Sample files"
    class="flex flex-col divide-y divide-zinc-200/70 dark:divide-zinc-800"
  >
    {#each SAMPLE_FILES as sample (sample.name)}
      <SampleRow {sample} {mode} />
    {/each}
  </ul>
</div>
