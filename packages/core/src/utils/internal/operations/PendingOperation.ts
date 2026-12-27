import type { OperationAnswer } from "src/types/internal/OperationAnswer";
import type { OperationContext } from "src/types/OperationContext";
import type { PorterClock } from "src/types/PorterClock";
import type { PorterErrorCode } from "src/types/PorterErrorCode";
import { createDeferred } from "src/utils/common/createDeferred";
import { getPorterError } from "src/utils/internal/errors/getPorterError";
import { PorterError } from "src/utils/PorterError";

type PendingOperationOptions<TValue> = {
  run: (context: OperationContext) => Promise<TValue>;
  clock: PorterClock;
  signal: AbortSignal | null;
  timeout: number | null;
  /** Takes a value that arrived after the operation had ended, which nobody else will hold. */
  discard: (value: TValue) => void;
  /** Hears the one answer, in the turn that decided it. */
  onAnswer: (answer: OperationAnswer<TValue>) => void;
};

// One adapter call that answers exactly once: with the adapter's value or
// failure, or at once when its signal, deadline or Porter ends it. A late
// answer from an adapter that ignored the abort changes nothing.
export class PendingOperation<TValue> {
  #state: "PENDING" | "ANSWERED" = "PENDING";
  #controller = new AbortController();
  #deferred = createDeferred<OperationAnswer<TValue>>();
  #cleanups: (() => void)[] = [];
  #options: PendingOperationOptions<TValue>;

  constructor(options: PendingOperationOptions<TValue>) {
    this.#options = options;
  }

  answer = this.#deferred.promise;

  start = () => {
    const { run, clock, signal, timeout } = this.#options;

    if (timeout !== null) {
      this.#cleanups.push(clock.setTimer(() => this.abort("TIMEOUT"), timeout));
    }

    if (signal !== null) {
      const handleAbort = () => this.abort("CANCELLED");

      signal.addEventListener("abort", handleAbort, { once: true });
      this.#cleanups.push(() =>
        signal.removeEventListener("abort", handleAbort),
      );
    }

    this.#call(run, clock);
  };

  // Never rejects: a throw, sync or async, becomes the failed answer.
  #call = async (
    run: PendingOperationOptions<TValue>["run"],
    clock: PorterClock,
  ) => {
    try {
      const value = await run({ signal: this.#controller.signal, clock });

      if (this.#state === "ANSWERED") {
        this.#options.discard(value);

        return;
      }

      this.#settle(Object.freeze({ status: "done", value }));
    } catch (thrown) {
      this.#settle(
        Object.freeze({ status: "failed", error: getPorterError(thrown) }),
      );
    }
  };

  abort = (code: PorterErrorCode) => {
    this.#controller.abort();
    this.#settle(
      Object.freeze({ status: "failed", error: new PorterError({ code }) }),
    );
  };

  // The first answer stands.
  #settle = (answer: OperationAnswer<TValue>) => {
    if (this.#state === "ANSWERED") {
      return;
    }

    this.#state = "ANSWERED";

    for (const cleanup of this.#cleanups.splice(0)) {
      cleanup();
    }

    this.#deferred.resolve(answer);
    this.#options.onAnswer(answer);
  };
}
