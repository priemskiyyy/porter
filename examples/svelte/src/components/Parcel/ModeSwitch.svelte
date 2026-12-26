<script lang="ts">
  import type { WriteMode } from "@priemskiyyy/porter";
  import { MODE_WORDS } from "example-shared/formatting/constants/modeWords";
  import { WRITE_MODES } from "example-shared/parcel/constants/modes";
  import { segmentStyles } from "example-shared/ui/styles/segmentStyles";

  type Props = {
    mode: WriteMode;
    onModeSelect: (mode: WriteMode) => void;
  };

  let { mode, onModeSelect }: Props = $props();
</script>

<div
  role="group"
  aria-label="Write mode"
  class="inline-flex rounded-lg bg-zinc-200/70 p-1 dark:bg-zinc-800"
>
  {#each WRITE_MODES as option (option)}
    <button
      type="button"
      aria-pressed={option === mode}
      onclick={() => onModeSelect(option)}
      class={segmentStyles({ selected: option === mode })}
    >
      {MODE_WORDS[option].label}
    </button>
  {/each}
</div>
