import type { PanelPosition } from "src/types/internal/PanelPosition";

/** Where the open state, the dock and the size are remembered in `localStorage`. */
export const PREFERENCES_KEY = "@priemskiyyy/porter-devtools";

/** Pixels the panel is tall when docked to the bottom, and wide when docked to the right, until resized. */
export const DEFAULT_PANEL_SIZE = Object.freeze({
  bottom: 420,
  right: 520,
} satisfies Record<PanelPosition, number>);

/** The fewest pixels a resize leaves the panel. */
export const MIN_PANEL_SIZE = 240;

/** Pixels of the page a resize always leaves uncovered. */
export const EDGE_MARGIN = 24;

/** Pixels one arrow key resizes the panel by. */
export const KEYBOARD_STEP = 24;

/** Above the host page's own layers. */
export const Z_INDEX_DEVTOOLS = 99_999;
