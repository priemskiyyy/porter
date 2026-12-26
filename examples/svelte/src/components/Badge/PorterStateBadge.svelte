<script lang="ts">
  import { useDiagnostics } from "@priemskiyyy/porter-svelte";
  import { PORTER_STATE_WORDS } from "example-shared/formatting/constants/porterStateWords";
  import { PORTER_STATE_TONES } from "example-shared/ui/constants/tones";
  import { dotStyles } from "example-shared/ui/styles/dotStyles";
  import Badge from "src/components/Badge/Badge.svelte";

  const diagnostics = useDiagnostics();
  const state = $derived(diagnostics.current.state);
</script>

<Badge tone={PORTER_STATE_TONES[state]}>
  <span
    aria-hidden="true"
    class={dotStyles({ tone: PORTER_STATE_TONES[state] })}
  ></span>
  {PORTER_STATE_WORDS[state]}
</Badge>
