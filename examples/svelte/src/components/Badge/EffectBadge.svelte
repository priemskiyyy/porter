<script lang="ts">
  import type { DestinationEffect } from "@priemskiyyy/porter";
  import { EFFECT_WORDS } from "example-shared/formatting/constants/effectWords";
  import { EFFECT_ICONS } from "example-shared/ui/constants/icons";
  import { EFFECT_TONES } from "example-shared/ui/constants/tones";
  import Badge from "src/components/Badge/Badge.svelte";
  import BaseIcon from "src/components/BaseIcon/BaseIcon.svelte";

  type Props = { effect: DestinationEffect };

  let { effect }: Props = $props();
</script>

<Badge tone={EFFECT_TONES[effect]}>
  <BaseIcon src={EFFECT_ICONS[effect]} size="xsmall" />
  {EFFECT_WORDS[effect].label}
</Badge>
