/** Writes running at once when `limits.concurrency` is not set. */
export const DEFAULT_CONCURRENCY = 3;

/** Writes waiting at once when `limits.queue` is not set. */
export const DEFAULT_QUEUE_CAPACITY = 1_000;

/** Ended transfers kept in `porter.transfers` when `limits.history` is not set. */
export const DEFAULT_HISTORY = 50;

/** Attempts per write, the first included, when `retry.attempts` is not set. */
export const DEFAULT_ATTEMPTS = 3;

/** Milliseconds the first retry waits at most, before jitter. */
export const DEFAULT_RETRY_BASE = 500;

/** Milliseconds no retry waits beyond, before jitter. */
export const DEFAULT_RETRY_MAXIMUM = 30_000;

/** The longest delay a timer holds: setTimeout overflows above it and fires at once. */
export const MAXIMUM_TIMER = 2_147_483_647;

/** Doublings after which a backoff step exceeds every timer, so a larger exponent only risks 0 * Infinity. */
export const MAXIMUM_BACKOFF_DOUBLINGS = 31;

/** Milliseconds between two published progress updates of one transfer. */
export const PROGRESS_INTERVAL = 100;
