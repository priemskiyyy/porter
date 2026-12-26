import type { WriteMode } from "@priemskiyyy/porter";
import { createSignal } from "solid-js";
import type { Component } from "solid-js";

import type { ParcelServer } from "example-shared/backend/types/ParcelServer";
import { ICONS } from "example-shared/ui/constants/icons";
import { CARD_CLASS_NAME } from "example-shared/ui/styles/cardStyles";
import { BaseIcon } from "src/components/BaseIcon/BaseIcon";
import { ModeSwitch } from "src/components/Parcel/ModeSwitch";
import { SampleList } from "src/components/Parcel/SampleList";
import { SharedFiles } from "src/components/Parcel/SharedFiles";
import { StatusBar } from "src/components/Parcel/StatusBar";
import { TransferList } from "src/components/Parcel/TransferList";

type ParcelAppProps = { server: ParcelServer };

export const ParcelApp: Component<ParcelAppProps> = (props) => {
  const [mode, setMode] = createSignal<WriteMode>("create");

  return (
    <section
      aria-label="Parcel"
      class={`min-w-0 overflow-hidden ${CARD_CLASS_NAME}`}
    >
      <header class="flex flex-wrap items-center gap-3 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
        <span class="text-sm font-semibold">
          Studio inbox{" "}
          <span class="font-normal text-zinc-500 dark:text-zinc-400">
            · through Parcel's server
          </span>
        </span>
        <div class="ml-auto">
          <ModeSwitch mode={mode()} onModeSelect={setMode} />
        </div>
      </header>
      <p class="flex items-center gap-2 border-b border-amber-200/70 bg-amber-50/80 px-4 py-2 text-sm text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-200">
        <BaseIcon src={ICONS.flask} size="regular" />
        Upload a file twice as a create and the bucket refuses it. Cancel the
        video halfway and Porter says it may be in the bucket.
      </p>
      <SampleList mode={mode()} />
      <div class="border-t border-zinc-200 dark:border-zinc-800">
        <TransferList />
      </div>
      <div class="border-t border-zinc-200 dark:border-zinc-800">
        <SharedFiles server={props.server} />
      </div>
      <StatusBar />
    </section>
  );
};
