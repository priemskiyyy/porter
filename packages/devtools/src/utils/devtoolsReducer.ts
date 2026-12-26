import type { DevtoolsAction } from "src/types/internal/DevtoolsAction";
import type { DevtoolsState } from "src/types/internal/DevtoolsState";
import { assertUnreachable } from "src/utils/assertUnreachable";

export const devtoolsReducer = (
  state: DevtoolsState,
  action: DevtoolsAction,
): DevtoolsState => {
  if (action.type === "OPEN") {
    return { ...state, panel: { state: "OPEN", autoFocus: true } };
  }

  if (action.type === "CLOSE") {
    return {
      ...state,
      panel: { state: "CLOSED", autoFocus: true, seen: action.seen },
    };
  }

  if (action.type === "TOGGLE_PAUSE") {
    return { ...state, isPaused: !state.isPaused };
  }

  return assertUnreachable(action);
};
