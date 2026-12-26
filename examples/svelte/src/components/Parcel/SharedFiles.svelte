<script lang="ts">
  import type { ParcelServer } from "example-shared/backend/types/ParcelServer";
  import { formatBytes } from "example-shared/formatting/formatBytes";
  import { ICONS } from "example-shared/ui/constants/icons";
  import BaseIcon from "src/components/BaseIcon/BaseIcon.svelte";
  import { useExternalStore } from "src/utilities/useExternalStore";

  type Props = { server: ParcelServer };

  let { server }: Props = $props();

  const files = useExternalStore(
    (listener) => server.files.subscribe(listener),
    () => server.files.get(),
  );
</script>

<div class="flex flex-col border-t border-zinc-200 dark:border-zinc-800">
  <div
    class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-4 pt-3"
  >
    <h3 class="text-sm font-semibold">Shared with the studio</h3>
    <p class="text-xs text-zinc-500 dark:text-zinc-400">
      What Parcel's server confirmed.
    </p>
  </div>
  {#if files.current.length === 0}
    <p class="px-4 py-3 text-sm text-zinc-500 dark:text-zinc-400">
      Nothing is shared yet.
    </p>
  {:else}
    <ul
      aria-label="Shared files"
      class="flex flex-col divide-y divide-zinc-200/70 dark:divide-zinc-800"
    >
      {#each files.current as file (file.key)}
        <li class="flex items-center gap-3 px-4 py-2.5">
          <BaseIcon src={ICONS.tray} size="regular" class="text-teal-600" />
          <span class="min-w-0 flex-1 truncate text-sm font-medium">
            {file.name}
          </span>
          <span
            class="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums"
          >
            {formatBytes(file.size)}
          </span>
        </li>
      {/each}
    </ul>
  {/if}
</div>
