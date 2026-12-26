import type { PorterSnapshot } from "@priemskiyyy/porter";

import { PorterIcon } from "src/components/PorterIcon";
import { formatCounters } from "src/formatting/formatCounters";
import type { PanelPosition } from "src/types/internal/PanelPosition";
import { assertUnreachable } from "src/utils/assertUnreachable";

// The dock button names the edge it moves the panel to.
const describeDock = (position: PanelPosition) => {
  if (position === "bottom") {
    return "Dock to the right";
  }

  if (position === "right") {
    return "Dock to the bottom";
  }

  return assertUnreachable(position);
};

type PanelHeaderProps = {
  snapshot: PorterSnapshot;
  position: PanelPosition;
  onDock: () => void;
  onClose: () => void;
};

export const PanelHeader = (props: PanelHeaderProps) => (
  <header class="header">
    <PorterIcon />
    <strong>Porter</strong>
    <span class="status" data-state={props.snapshot.state}>
      <span class="dot" data-state={props.snapshot.state} />
      {props.snapshot.state}
    </span>
    <code class="counters" title="Transfers running, transfers waiting">
      {formatCounters(props.snapshot.queue)}
    </code>
    <button
      type="button"
      class="icon-button"
      aria-label={describeDock(props.position)}
      onClick={() => props.onDock()}
    >
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
        <rect
          x="1.5"
          y="1.5"
          width="11"
          height="11"
          rx="2"
          fill="none"
          stroke="currentColor"
          stroke-width="1.4"
        />
        {props.position === "bottom" ? (
          <rect
            x="8"
            y="1.5"
            width="4.5"
            height="11"
            rx="1"
            fill="currentColor"
          />
        ) : (
          <rect
            x="1.5"
            y="8"
            width="11"
            height="4.5"
            rx="1"
            fill="currentColor"
          />
        )}
      </svg>
    </button>
    <button
      type="button"
      class="icon-button"
      aria-label="Close devtools"
      onClick={() => props.onClose()}
    >
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
        <path
          d="M3 3l8 8M11 3l-8 8"
          fill="none"
          stroke="currentColor"
          stroke-width="1.6"
          stroke-linecap="round"
        />
      </svg>
    </button>
  </header>
);
