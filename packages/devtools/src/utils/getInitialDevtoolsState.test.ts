import { expect, test } from "vitest";

import { getInitialDevtoolsState } from "src/utils/getInitialDevtoolsState";

test("the initial state opens only when asked, never moves focus on mount, and has seen nothing", () => {
  expect(getInitialDevtoolsState(false)).toEqual({
    panel: { state: "CLOSED", autoFocus: false, seen: 0 },
    isPaused: false,
  });
  expect(getInitialDevtoolsState(true)).toEqual({
    panel: { state: "OPEN", autoFocus: false },
    isPaused: false,
  });
});
