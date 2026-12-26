<script lang="ts">
  import { useTransfers } from "@priemskiyyy/porter-svelte";
  import TransferRow from "src/components/Parcel/TransferRow.svelte";

  const transfers = useTransfers();
  const newestFirst = $derived([...transfers.current].reverse());
</script>

<div class="flex flex-col border-t border-zinc-200 dark:border-zinc-800">
  <div
    class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-4 pt-3"
  >
    <h3 class="text-sm font-semibold">Uploads</h3>
    <p class="text-xs text-zinc-500 dark:text-zinc-400">
      Cancelling stops the upload. It takes back nothing the bucket kept.
    </p>
  </div>
  {#if newestFirst.length === 0}
    <p class="px-4 py-3 text-sm text-zinc-500 dark:text-zinc-400">
      Nothing is uploading.
    </p>
  {:else}
    <ul
      aria-label="Uploads"
      class="flex flex-col divide-y divide-zinc-200/70 dark:divide-zinc-800"
    >
      {#each newestFirst as transfer (transfer.id)}
        <TransferRow {transfer} />
      {/each}
    </ul>
  {/if}
</div>
