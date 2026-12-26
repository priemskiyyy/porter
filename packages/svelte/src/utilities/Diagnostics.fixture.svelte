<script lang="ts">
  import { useDiagnostics } from "./useDiagnostics.js";

  const diagnostics = useDiagnostics();
</script>

<span
  >{diagnostics.current.state}:{diagnostics.current.storages
    .length}:{diagnostics.current.transfers.length}:{diagnostics.current.queue
    .running}:{diagnostics.current.queue.waiting}</span
>
