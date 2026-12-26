import type { ParentComponent } from "solid-js";

import type { Tone } from "example-shared/types/Tone";
import { badgeStyles } from "example-shared/ui/styles/badgeStyles";

type BadgeProps = { tone: Tone };

export const Badge: ParentComponent<BadgeProps> = (props) => (
  <span class={badgeStyles({ tone: props.tone })}>{props.children}</span>
);
