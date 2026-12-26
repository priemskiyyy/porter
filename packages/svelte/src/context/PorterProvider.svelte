<!--
@component Publishes one Porter to the components below and does nothing
else: whoever constructed it disposes it, so mounting starts no transfer and
unmounting cancels none.
@example `<PorterProvider {porter}><Application /></PorterProvider>`
-->
<script lang="ts">
  import { setContext } from "svelte";
  import { PORTER_CONTEXT } from "./PorterContext.js";
  import type { PorterContextValue } from "./PorterContext.js";
  import type { PorterProviderProps } from "../types/PorterProviderProps.js";

  const props: PorterProviderProps = $props();

  setContext(PORTER_CONTEXT, {
    get current() {
      return props.porter;
    },
  } satisfies PorterContextValue);
</script>

{#if props.children}
  {@render props.children()}
{/if}
