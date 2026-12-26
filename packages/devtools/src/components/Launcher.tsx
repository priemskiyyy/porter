import type { PorterSnapshot } from "@priemskiyyy/porter";

import { PorterIcon } from "src/components/PorterIcon";
import { formatLauncherLabel } from "src/formatting/formatLauncherLabel";
import { useAutoFocus } from "src/hooks/useAutoFocus";

// An error the panel has not shown yet outranks the Porter's state.
const toDotState = (unseenErrors: number, state: PorterSnapshot["state"]) => {
  if (unseenErrors > 0) {
    return "error";
  }

  return state;
};

type LauncherProps = {
  state: PorterSnapshot["state"];
  unseenErrors: number;
  autoFocus: boolean;
  onOpen: () => void;
};

export const Launcher = (props: LauncherProps) => {
  const focusOnMount = useAutoFocus(props.autoFocus);

  return (
    <button
      ref={focusOnMount}
      type="button"
      class="launcher"
      aria-label={formatLauncherLabel(props.unseenErrors)}
      onClick={() => props.onOpen()}
    >
      <PorterIcon />
      <span>Porter</span>
      <span
        class="dot"
        data-state={toDotState(props.unseenErrors, props.state)}
      />
    </button>
  );
};
