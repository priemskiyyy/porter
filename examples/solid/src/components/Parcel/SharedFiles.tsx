import { For, Show } from "solid-js";
import type { Component } from "solid-js";

import type { ParcelServer } from "example-shared/backend/types/ParcelServer";
import { formatBytes } from "example-shared/formatting/formatBytes";
import { STATUS_ICONS } from "example-shared/ui/constants/icons";
import { BaseIcon } from "src/components/BaseIcon/BaseIcon";
import { useExternalStore } from "src/primitives/useExternalStore";

type SharedFilesProps = { server: ParcelServer };

/** What the studio sees: the files Parcel's server confirmed, not the ones whose bytes were sent. */
export const SharedFiles: Component<SharedFilesProps> = (props) => {
  const files = useExternalStore(props.server.files);

  return (
    <div class="flex flex-col">
      <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-4 pt-3">
        <h3 class="text-sm font-semibold">Shared with the studio</h3>
        <p class="text-xs text-zinc-500 dark:text-zinc-400">
          Listed once Parcel's server confirms the upload.
        </p>
      </div>
      <Show
        when={files().length > 0}
        fallback={
          <p class="px-4 py-3 text-sm text-zinc-500 dark:text-zinc-400">
            Nothing shared yet.
          </p>
        }
      >
        <ul
          aria-label="Shared files"
          class="flex flex-col divide-y divide-zinc-200/70 dark:divide-zinc-800"
        >
          <For each={files()}>
            {(file) => (
              <li class="flex items-center gap-3 px-4 py-2.5">
                <BaseIcon
                  src={STATUS_ICONS.succeeded}
                  size="regular"
                  class="text-emerald-600 dark:text-emerald-400"
                />
                <span class="min-w-0 flex-1 truncate text-sm font-medium">
                  {file.name}
                </span>
                <span class="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                  {formatBytes(file.size)}
                </span>
              </li>
            )}
          </For>
        </ul>
      </Show>
    </div>
  );
};
