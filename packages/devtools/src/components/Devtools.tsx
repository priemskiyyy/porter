import {
  ErrorBoundary,
  createEffect,
  createMemo,
  createSignal,
  on,
  onCleanup,
  untrack,
} from "solid-js";
import type { Accessor } from "solid-js";
import { Launcher } from "src/components/Launcher";
import { DevtoolsPanel } from "src/components/Panel/DevtoolsPanel";
import { useObservableValue } from "src/hooks/useObservableValue";
import { useStoredValue } from "src/hooks/useStoredValue";
import { styles } from "src/styles";
import type { DevtoolsAction } from "src/types/internal/DevtoolsAction";
import type { ObservedPorter } from "src/types/ObservedPorter";
import { assertUnreachable } from "src/utils/assertUnreachable";
import { DEFAULT_PANEL_SIZE, PREFERENCES_KEY } from "src/utils/constants/panel";
import { devtoolsReducer } from "src/utils/devtoolsReducer";
import type { EventLog } from "src/utils/EventLog";
import { getInitialDevtoolsState } from "src/utils/getInitialDevtoolsState";
import { parsePreferences } from "src/utils/parsePreferences";

type DevtoolsProps = {
  porter: Accessor<ObservedPorter>;
  maxEvents: Accessor<number>;
  initialIsOpen: boolean;
  log: EventLog;
};

export const Devtools = (props: DevtoolsProps) => {
  const [preferences, setPreferences] = useStoredValue(
    PREFERENCES_KEY,
    parsePreferences,
    {},
  );

  const [state, setState] = createSignal(
    getInitialDevtoolsState(preferences().isOpen ?? props.initialIsOpen),
  );

  const snapshot = useObservableValue(() => props.porter().diagnostics);
  const events = useObservableValue(() => props.log);
  const panel = createMemo(() => state().panel);
  const isPaused = createMemo(() => state().isPaused);
  const position = createMemo(() => preferences().position ?? "bottom");

  const size = createMemo(() => {
    const { height, width } = preferences();
    const current = position();

    if (current === "bottom") {
      return height ?? DEFAULT_PANEL_SIZE.bottom;
    }

    if (current === "right") {
      return width ?? DEFAULT_PANEL_SIZE.right;
    }

    return assertUnreachable(current);
  });

  const unseenErrors = createMemo(() => {
    // The log says when to count again.
    events();

    if (panel().state !== "CLOSED") {
      return 0;
    }

    return props.log.countUnseenErrors();
  });

  const dispatch = (action: DevtoolsAction) => {
    setState((current) => devtoolsReducer(current, action));
  };

  const handleSizeChange = (next: number) => {
    const current = position();

    if (current === "bottom") {
      setPreferences({ ...preferences(), height: next });

      return;
    }

    if (current === "right") {
      setPreferences({ ...preferences(), width: next });

      return;
    }

    assertUnreachable(current);
  };

  const handleDock = () => {
    const current = position();

    if (current === "bottom") {
      setPreferences({ ...preferences(), position: "right" });

      return;
    }

    if (current === "right") {
      setPreferences({ ...preferences(), position: "bottom" });

      return;
    }

    assertUnreachable(current);
  };

  // Ids only grow, so an error newer than the last one on screen was never seen.
  const markSeen = () => {
    props.log.look(events()[0]?.id ?? 0);
  };

  const handleClose = () => {
    markSeen();
    dispatch({ type: "CLOSE" });
  };

  onCleanup(() => {
    if (panel().state === "OPEN") {
      markSeen();
    }
  });

  createEffect(() => {
    props.log.setLimit(props.maxEvents());
  });

  createEffect(() => {
    if (isPaused()) {
      return;
    }

    const { diagnostics } = props.porter();

    onCleanup(diagnostics.events.subscribe(props.log.add));
  });

  // Nothing is stored until the user opens or closes the panel, and reading the preferences here would re-run this on its own write.
  createEffect(
    on(
      () => panel().state === "OPEN",
      (isOpen) => {
        setPreferences({ ...untrack(preferences), isOpen });
      },
      { defer: true },
    ),
  );

  return (
    <div class="root" data-porter-devtools="">
      <style>{styles}</style>
      <ErrorBoundary
        fallback={
          <p class="failure" role="alert">
            Porter devtools failed to render. Your application is not affected.
          </p>
        }
      >
        {(() => {
          const current = panel();

          if (current.state === "OPEN") {
            return (
              <DevtoolsPanel
                snapshot={snapshot()}
                events={events()}
                isPaused={isPaused()}
                autoFocus={current.autoFocus}
                position={position()}
                size={size()}
                onSizeChange={handleSizeChange}
                onDock={handleDock}
                onTogglePause={() => dispatch({ type: "TOGGLE_PAUSE" })}
                onClear={props.log.clear}
                onClose={handleClose}
              />
            );
          }

          if (current.state === "CLOSED") {
            return (
              <Launcher
                state={snapshot().state}
                unseenErrors={unseenErrors()}
                autoFocus={current.autoFocus}
                onOpen={() => dispatch({ type: "OPEN" })}
              />
            );
          }

          return assertUnreachable(current);
        })()}
      </ErrorBoundary>
    </div>
  );
};
