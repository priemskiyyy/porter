<script lang="ts">
  import type { Transfer } from "@priemskiyyy/porter";
  import { useDiagnostics } from "./useDiagnostics.js";
  import { useTransfer } from "./useTransfer.js";
  import { useTransfers } from "./useTransfers.js";

  type Props = { transfer: Transfer | null };

  const props: Props = $props();
  const state = useTransfer(() => props.transfer);
  const transfers = useTransfers();
  const diagnostics = useDiagnostics();
</script>

<span data-key={props.transfer?.key ?? "none"}
  >{props.transfer?.key ?? "none"}:{state.current?.status ?? "none"}:{transfers
    .current.length}:{diagnostics.current.queue.running}</span
>
