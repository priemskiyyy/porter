<script lang="ts">
  import type { Transfer } from "@priemskiyyy/porter";
  import PorterProvider from "../context/PorterProvider.svelte";
  import type { RegisteredPorter } from "../types/Register.js";
  import Recorder from "./Recorder.fixture.svelte";

  type Props = {
    porter: RegisteredPorter;
    transfer: Transfer | null;
    record: (entry: string) => void;
  };

  const props: Props = $props();
</script>

<PorterProvider porter={props.porter}
  ><Recorder transfer={props.transfer} record={props.record} /></PorterProvider
>
