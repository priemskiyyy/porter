<script lang="ts">
  import { useDiagnostics } from "@priemskiyyy/porter-svelte";

  const diagnostics = useDiagnostics();
</script>

<!-- What Porter's diagnostics say about the queue, which carries no key or byte. -->
<footer
  aria-label="Queue"
  class="flex flex-wrap gap-x-4 gap-y-1 border-t border-zinc-200 px-4 py-2 font-mono text-xs text-zinc-500 dark:text-zinc-400 dark:border-zinc-800"
>
  <span class="font-semibold text-zinc-600 dark:text-zinc-300"> Porter </span>
  <span>running {diagnostics.current.queue.running}</span>
  <span>waiting {diagnostics.current.queue.waiting}</span>
  <span>listed {diagnostics.current.transfers.length}</span>
</footer>
