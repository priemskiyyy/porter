<script lang="ts">
  import { useTransfers } from "@priemskiyyy/porter-svelte";
  import { ICONS } from "example-shared/ui/constants/icons";
  import { CARD_CLASS_NAME } from "example-shared/ui/styles/cardStyles";
  import EmptyState from "src/components/EmptyState/EmptyState.svelte";
  import IconTile from "src/components/IconTile/IconTile.svelte";
  import TransferDetails from "src/components/Transfer/TransferDetails.svelte";

  const transfers = useTransfers();
  const latest = $derived(transfers.current.at(-1));
</script>

<section
  aria-label="Latest transfer"
  class={["flex h-full min-w-0 flex-col gap-4 p-5", CARD_CLASS_NAME]}
>
  <header class="flex flex-col gap-1.5">
    <div class="flex flex-wrap items-center gap-2">
      <IconTile icon={ICONS.pulse} />
      <h3
        class="text-base font-semibold tracking-tight text-zinc-800 dark:text-zinc-200"
      >
        Latest transfer
      </h3>
    </div>
    <p class="text-sm text-zinc-500 dark:text-zinc-400">
      What the last upload did, as three facts Porter never reports as one
      another: the bytes left, the bucket kept them, Parcel confirmed them.
    </p>
  </header>
  {#if latest === undefined}
    <EmptyState
      icon={ICONS.cloudArrowUp}
      title="Nothing uploaded yet"
      description="Upload a sample file, and what reached the bucket lands here."
    />
  {:else}
    <!-- Keyed by the transfer, so each new one mounts afresh and flashes. -->
    {#key latest.id}
      <TransferDetails transfer={latest} />
    {/key}
  {/if}
</section>
