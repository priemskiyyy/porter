/** Milliseconds between two tries to cancel a task the native side has not registered yet. */
export const CANCEL_RETRY_DELAY = 100;

/** How many times a cancel that found no registered native task is sent again. */
export const CANCEL_RETRIES = 50;
