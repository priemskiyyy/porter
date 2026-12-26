import type { WriteMode } from "@priemskiyyy/porter";
import { For } from "solid-js";
import type { Component } from "solid-js";

import { MODE_WORDS } from "example-shared/formatting/constants/modeWords";
import { SAMPLE_FILES } from "example-shared/parcel/constants/samples";
import { SampleRow } from "src/components/Parcel/SampleRow";

type SampleListProps = { mode: WriteMode };

export const SampleList: Component<SampleListProps> = (props) => (
  <div class="flex flex-col">
    <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-4 pt-3">
      <h3 class="text-sm font-semibold">Sample files</h3>
      <p class="text-xs text-zinc-500 dark:text-zinc-400">
        {MODE_WORDS[props.mode].hint}
      </p>
    </div>
    <ul
      aria-label="Sample files"
      class="flex flex-col divide-y divide-zinc-200/70 dark:divide-zinc-800"
    >
      <For each={SAMPLE_FILES}>
        {(sample) => <SampleRow sample={sample} mode={props.mode} />}
      </For>
    </ul>
  </div>
);
