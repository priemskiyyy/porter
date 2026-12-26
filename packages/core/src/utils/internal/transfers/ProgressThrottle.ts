import type { PorterClock } from "src/types/PorterClock";
import type { TransferProgress } from "src/types/TransferProgress";
import { PROGRESS_INTERVAL } from "src/utils/constants/defaults";

// Publishes at most one progress update per interval. The latest sample is
// never lost: a timer publishes it, or the next state change takes it.
export class ProgressThrottle {
  #clock: PorterClock;
  #publish: (progress: TransferProgress) => void;
  #publishedAt: number | null = null;
  #pending: TransferProgress | null = null;
  #cancelTimer: (() => void) | null = null;

  constructor(
    clock: PorterClock,
    publish: (progress: TransferProgress) => void,
  ) {
    this.#clock = clock;
    this.#publish = publish;
  }

  report = (progress: TransferProgress) => {
    const now = this.#clock.monotonic();

    if (
      this.#publishedAt === null ||
      now - this.#publishedAt >= PROGRESS_INTERVAL
    ) {
      this.take();
      this.#publishedAt = now;
      this.#publish(progress);

      return;
    }

    this.#pending = progress;

    if (this.#cancelTimer === null) {
      this.#cancelTimer = this.#clock.setTimer(
        this.#flush,
        PROGRESS_INTERVAL - (now - this.#publishedAt),
      );
    }
  };

  // Hands the unpublished sample to a state change that publishes anyway.
  take = () => {
    const pending = this.#pending;

    this.#pending = null;
    this.#cancelTimer?.();
    this.#cancelTimer = null;

    return pending;
  };

  #flush = () => {
    this.#cancelTimer = null;

    const pending = this.#pending;

    if (pending === null) {
      return;
    }

    this.#pending = null;
    this.#publishedAt = this.#clock.monotonic();
    this.#publish(pending);
  };
}
