<script lang="ts">
  import PorterProvider from "../context/PorterProvider.svelte";
  import type { RegisteredPorter } from "../types/Register.js";
  import Diagnostics from "./Diagnostics.fixture.svelte";

  const props: { porter: RegisteredPorter } = $props();
</script>

<PorterProvider porter={props.porter}><Diagnostics /></PorterProvider>
