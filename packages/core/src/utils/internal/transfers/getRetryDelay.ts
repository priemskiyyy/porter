import type { RetryPolicy } from "src/types/internal/RetryPolicy";
import { MAXIMUM_BACKOFF_DOUBLINGS } from "src/utils/constants/defaults";

// Full jitter: anywhere from zero up to the exponential step, so clients that
// failed together do not retry together.
export const getRetryDelay = (
  attempt: number,
  { delay }: RetryPolicy,
  random: () => number,
) =>
  Math.floor(
    random() *
      Math.min(
        delay.maximum,
        delay.base * 2 ** Math.min(attempt - 1, MAXIMUM_BACKOFF_DOUBLINGS),
      ),
  );
