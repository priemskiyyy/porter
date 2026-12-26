<script lang="ts">
  import type { Transfer } from "@priemskiyyy/porter";
  import { useTransfer } from "./useTransfer.js";

  type Props = { transfer: Transfer | null; record: (entry: string) => void };

  const props: Props = $props();
  const state = useTransfer(() => props.transfer);

  // Records every combination the template would render, as it forms.
  $effect.pre(() => {
    props.record(
      `${props.transfer?.key ?? "none"}:${state.current?.status ?? "none"}`,
    );
  });
</script>
