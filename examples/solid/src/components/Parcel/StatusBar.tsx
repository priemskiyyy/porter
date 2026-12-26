import { useDiagnostics } from "@priemskiyyy/porter-solid";
import type { Component } from "solid-js";

/** What Porter's diagnostics say about the queue, which carry no key, name or byte. */
export const StatusBar: Component = () => {
  const diagnostics = useDiagnostics();

  return (
    <footer
      aria-label="Queue"
      class="flex flex-wrap gap-x-4 gap-y-1 border-t border-zinc-200 px-4 py-2 font-mono text-xs text-zinc-500 dark:text-zinc-400 dark:border-zinc-800"
    >
      <span class="font-semibold text-zinc-600 dark:text-zinc-300">
        Porter queue
      </span>
      <span>running {diagnostics().queue.running}</span>
      <span>waiting {diagnostics().queue.waiting}</span>
      <span>transfers {diagnostics().transfers.length}</span>
    </footer>
  );
};
