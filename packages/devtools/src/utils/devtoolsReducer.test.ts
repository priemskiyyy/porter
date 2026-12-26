import { expect, test } from "vitest";

import { devtoolsReducer } from "src/utils/devtoolsReducer";
import { getInitialDevtoolsState } from "src/utils/getInitialDevtoolsState";

test("opening and closing move focus, and closing remembers the newest event on screen", () => {
  const opened = devtoolsReducer(getInitialDevtoolsState(false), {
    type: "OPEN",
  });

  expect(opened.panel).toEqual({ state: "OPEN", autoFocus: true });

  const closed = devtoolsReducer(opened, { type: "CLOSE", seen: 42 });

  expect(closed.panel).toEqual({ state: "CLOSED", autoFocus: true, seen: 42 });
});

test("pausing toggles and leaves the panel alone", () => {
  const initial = getInitialDevtoolsState(true);
  const paused = devtoolsReducer(initial, { type: "TOGGLE_PAUSE" });

  expect(paused).toEqual({
    panel: { state: "OPEN", autoFocus: false },
    isPaused: true,
  });
  expect(paused.panel).toBe(initial.panel);
  expect(devtoolsReducer(paused, { type: "TOGGLE_PAUSE" }).isPaused).toBe(
    false,
  );
});
