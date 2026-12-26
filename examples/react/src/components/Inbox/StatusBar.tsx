import { useDiagnostics } from "@priemskiyyy/porter-react";
import type React from "react";

/** What Porter's diagnostics say about the inbox, which carries no file name. */
export const StatusBar: React.FunctionComponent = () => {
  const { storages, queue, transfers } = useDiagnostics();

  return (
    <footer
      aria-label="Porter"
      className="flex flex-wrap gap-x-4 gap-y-1 border-t border-zinc-200 px-4 py-2 font-mono text-xs text-zinc-500 dark:text-zinc-400 dark:border-zinc-800"
    >
      <span className="font-semibold text-zinc-600 dark:text-zinc-300">
        Porter
      </span>
      <span>storages {storages.length}</span>
      <span>running {queue.running}</span>
      <span>waiting {queue.waiting}</span>
      <span>listed {transfers.length}</span>
    </footer>
  );
};
