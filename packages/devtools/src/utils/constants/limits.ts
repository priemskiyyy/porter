/** Events the timeline keeps when `maxEvents` is not set or not a number. */
export const DEFAULT_MAX_EVENTS = 200;

/** The most events the timeline keeps, whatever `maxEvents` asks for. */
export const MAX_EVENTS_LIMIT = 1_000;

/** The most transfer rows the panel renders, the newest, so a bulk queue costs one screenful of work. */
export const MAX_TRANSFER_ROWS = 100;

/** The most timeline rows the panel renders, the newest first, whatever the log keeps. */
export const MAX_EVENT_ROWS = 100;
