<script lang="ts">
  import { PorterProvider } from "@priemskiyyy/porter-svelte";
  import type { createPorter } from "src/porter.fixture";
  import Host from "src/svelteHost.fixture.svelte";

  const props: { porter: ReturnType<typeof createPorter>["porter"] } = $props();
</script>

<PorterProvider porter={props.porter}>
  <Host />
</PorterProvider>
