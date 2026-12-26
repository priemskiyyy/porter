export type DevtoolsAction =
  { type: "OPEN" } | { type: "CLOSE"; seen: number } | { type: "TOGGLE_PAUSE" };
