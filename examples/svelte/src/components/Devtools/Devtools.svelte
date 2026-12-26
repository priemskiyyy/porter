<script lang="ts">
  import { createDevtools } from "@priemskiyyy/porter-devtools/svelte";

  const devtools = createDevtools();
</script>

<div {@attach devtools}></div>
