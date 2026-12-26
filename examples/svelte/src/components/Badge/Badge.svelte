<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Tone } from "example-shared/types/Tone";
  import { badgeStyles } from "example-shared/ui/styles/badgeStyles";

  type Props = { tone: Tone; children: Snippet };

  let { tone, children }: Props = $props();
</script>

<span class={badgeStyles({ tone })}>{@render children()}</span>
