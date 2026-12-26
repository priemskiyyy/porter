<script lang="ts">
  import type { Transfer } from "@priemskiyyy/porter";
  import PorterProvider from "../context/PorterProvider.svelte";
  import type { RegisteredPorter } from "../types/Register.js";
  import Status from "./Status.fixture.svelte";

  type Props = { porter: RegisteredPorter; transfer: Transfer | null };

  const props: Props = $props();
</script>

<PorterProvider porter={props.porter}
  ><Status transfer={props.transfer} /></PorterProvider
>
