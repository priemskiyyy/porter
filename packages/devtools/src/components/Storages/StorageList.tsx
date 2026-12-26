import type { StorageSummary } from "@priemskiyyy/porter";
import { Index, Show } from "solid-js";

import { formatStorageLine } from "src/formatting/formatStorageLine";
import { formatStorageWrites } from "src/formatting/formatStorageWrites";

type StorageListProps = {
  storages: StorageSummary[];
  selected: string | null;
  onSelect: (storage: string | null) => void;
};

// Rows are kept by position, because a Porter's storages never reorder, so a focused row survives a new snapshot.
export const StorageList = (props: StorageListProps) => (
  <nav class="storages" aria-label="Porter storages">
    <button
      type="button"
      class="storage"
      aria-pressed={props.selected === null}
      onClick={() => props.onSelect(null)}
    >
      <span class="storage-name">All storages</span>
      <span class="count">{props.storages.length}</span>
    </button>
    <Index each={props.storages}>
      {(storage) => (
        <button
          type="button"
          class="storage"
          aria-pressed={props.selected === storage().name}
          onClick={() => props.onSelect(storage().name)}
        >
          <span class="storage-name">{storage().name}</span>
          <small>{formatStorageLine(storage())}</small>
          <small>{formatStorageWrites(storage().write)}</small>
        </button>
      )}
    </Index>
    <Show when={props.storages.length === 0}>
      <p class="storage-empty">no storages</p>
    </Show>
  </nav>
);
