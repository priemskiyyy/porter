export type DevtoolsState = {
  panel:
    | { state: "OPEN"; autoFocus: boolean }
    | {
        state: "CLOSED";
        autoFocus: boolean;
        /** The id of the newest event on screen when the panel closed. */
        seen: number;
      };
  isPaused: boolean;
};
