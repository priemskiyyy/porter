import type { DevtoolsState } from "src/types/internal/DevtoolsState";

// Focus only moves after the user opens or closes the panel, never on mount.
export const getInitialDevtoolsState = (
  initialIsOpen: boolean,
): DevtoolsState => {
  if (initialIsOpen) {
    return { panel: { state: "OPEN", autoFocus: false }, isPaused: false };
  }

  return {
    panel: { state: "CLOSED", autoFocus: false, seen: 0 },
    isPaused: false,
  };
};
