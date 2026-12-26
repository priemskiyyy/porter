import { useDiagnostics } from "@priemskiyyy/porter-solid";
import type { Component } from "solid-js";

import { PORTER_STATE_WORDS } from "example-shared/formatting/constants/porterStateWords";
import { ICONS } from "example-shared/ui/constants/icons";
import { PORTER_STATE_TONES } from "example-shared/ui/constants/tones";
import { buttonStyles } from "example-shared/ui/styles/buttonStyles";
import { dotStyles } from "example-shared/ui/styles/dotStyles";
import { PAGE_CLASS_NAME } from "example-shared/ui/styles/pageStyles";
import { Badge } from "src/components/Badge/Badge";
import { BaseIcon } from "src/components/BaseIcon/BaseIcon";
import { IconTile } from "src/components/IconTile/IconTile";

// Nothing outlives the page, so reloading it is a complete reset.
const handleResetPress = () => {
  window.location.reload();
};

export const Header: Component = () => {
  const diagnostics = useDiagnostics();
  const tone = () => PORTER_STATE_TONES[diagnostics().state];

  return (
    <header class="sticky top-0 z-20 border-b border-zinc-200/70 bg-zinc-50/80 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/70">
      <div
        class={`flex flex-wrap items-center gap-x-4 gap-y-2 py-3 ${PAGE_CLASS_NAME}`}
      >
        <div class="mr-auto flex min-w-0 items-center gap-2">
          <IconTile src={ICONS.cloudArrowUp} />
          <h1 class="text-lg font-semibold">Parcel</h1>
          <Badge tone={tone()}>
            <span aria-hidden="true" class={dotStyles({ tone: tone() })} />
            {PORTER_STATE_WORDS[diagnostics().state]}
          </Badge>
        </div>
        <button
          type="button"
          onClick={handleResetPress}
          class={buttonStyles({ variant: "ghost", size: "small" })}
        >
          <BaseIcon src={ICONS.retry} size="small" />
          Reset demo
        </button>
      </div>
    </header>
  );
};
