import type { WriteMode } from "@priemskiyyy/porter";
import { For } from "solid-js";
import type { Component } from "solid-js";

import { MODE_WORDS } from "example-shared/formatting/constants/modeWords";
import { WRITE_MODES } from "example-shared/parcel/constants/modes";
import { segmentStyles } from "example-shared/ui/styles/segmentStyles";

type ModeSwitchProps = {
  mode: WriteMode;
  onModeSelect: (mode: WriteMode) => void;
};

export const ModeSwitch: Component<ModeSwitchProps> = (props) => (
  <div
    role="group"
    aria-label="Write mode"
    class="inline-flex max-w-full items-center rounded-lg bg-zinc-200/70 p-1 dark:bg-zinc-800"
  >
    <For each={WRITE_MODES}>
      {(mode) => (
        <button
          type="button"
          aria-pressed={mode === props.mode}
          onClick={() => props.onModeSelect(mode)}
          class={segmentStyles({ selected: mode === props.mode })}
        >
          {MODE_WORDS[mode].label}
        </button>
      )}
    </For>
  </div>
);
