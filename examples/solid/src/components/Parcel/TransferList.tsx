import { useTransfers } from "@priemskiyyy/porter-solid";
import { For, Show } from "solid-js";
import type { Component } from "solid-js";

import { TransferRow } from "src/components/Parcel/TransferRow";

export const TransferList: Component = () => {
  const transfers = useTransfers();
  const newestFirst = () => [...transfers()].reverse();

  return (
    <div class="flex flex-col">
      <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-4 pt-3">
        <h3 class="text-sm font-semibold">Transfers</h3>
        <p class="text-xs text-zinc-500 dark:text-zinc-400">
          Newest first. Cancel one while it runs.
        </p>
      </div>
      <Show
        when={transfers().length > 0}
        fallback={
          <p class="px-4 py-3 text-sm text-zinc-500 dark:text-zinc-400">
            No uploads yet.
          </p>
        }
      >
        <ul
          aria-label="Transfers"
          class="flex flex-col divide-y divide-zinc-200/70 dark:divide-zinc-800"
        >
          <For each={newestFirst()}>
            {(transfer) => <TransferRow transfer={transfer} />}
          </For>
        </ul>
      </Show>
    </div>
  );
};
