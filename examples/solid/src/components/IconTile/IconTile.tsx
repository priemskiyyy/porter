import type { Component } from "solid-js";

import { BaseIcon } from "src/components/BaseIcon/BaseIcon";

type IconTileProps = { src: string };

export const IconTile: Component<IconTileProps> = (props) => (
  <span
    aria-hidden="true"
    class="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-teal-100 text-teal-700 dark:bg-teal-900/50 dark:text-teal-300"
  >
    <BaseIcon src={props.src} size="regular" />
  </span>
);
