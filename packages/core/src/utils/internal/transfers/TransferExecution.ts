import type { AdapterCommit } from "src/types/AdapterCommit";
import type { AttemptContext } from "src/types/AttemptContext";
import type { DestinationEffect } from "src/types/DestinationEffect";
import type { FileMetadata } from "src/types/FileMetadata";
import type { DiagnosticEventInput } from "src/types/internal/DiagnosticEventInput";
import type { RetryPolicy } from "src/types/internal/RetryPolicy";
import type { WriteValidation } from "src/types/internal/WriteValidation";
import type { PorterClock } from "src/types/PorterClock";
import type { SourceKind } from "src/types/SourceKind";
import type { TerminalTransferState } from "src/types/TerminalTransferState";
import type { Transfer } from "src/types/Transfer";
import type { TransferBase } from "src/types/TransferBase";
import type { TransferProgress } from "src/types/TransferProgress";
import type { TransferStage } from "src/types/TransferStage";
import type { TransferState } from "src/types/TransferState";
import type { WriteMode } from "src/types/WriteMode";
import type { WriteOperation } from "src/types/WriteOperation";
import type { WriteRequest } from "src/types/WriteRequest";
import type { WriteResult } from "src/types/WriteResult";
import type { WriteSession } from "src/types/WriteSession";
import { callContained } from "src/utils/common/callContained";
import { createDeferred } from "src/utils/common/createDeferred";
import { ValueStore } from "src/utils/common/ValueStore";
import { RETRYABLE_ERRORS } from "src/utils/constants/errors";
import { getPorterError } from "src/utils/internal/errors/getPorterError";
import { copyMetadata } from "src/utils/internal/files/copyMetadata";
import { getRetryDelay } from "src/utils/internal/transfers/getRetryDelay";
import { getValidationError } from "src/utils/internal/transfers/getValidationError";
import { ProgressThrottle } from "src/utils/internal/transfers/ProgressThrottle";
import type { TransferQueue } from "src/utils/internal/transfers/TransferQueue";
import { PorterError } from "src/utils/PorterError";

const isCount = (value: number) => Number.isFinite(value) && value >= 0;

// A committed write has sent everything it was going to.
const getCompleteProgress = (progress: TransferProgress) => {
  if (progress.total === null) {
    return progress;
  }

  return Object.freeze({ transferred: progress.total, total: progress.total });
};

type ActiveVariant =
  | { status: "queued" }
  | { status: "running"; stage: TransferStage }
  | { status: "retrying"; error: PorterError; next: { at: number } };

type TerminalVariant =
  | { status: "succeeded"; result: WriteResult }
  | { status: "failed"; error: PorterError }
  | { status: "cancelled" };

// Where the transfer is in its life. A session exists from admission until it
// is disposed; DRAINING means the transfer ended while an attempt was still in
// flight, which keeps its queue slot and its session until it settles.
type Phase =
  | { kind: "PENDING"; request: WriteRequest }
  | { kind: "QUEUED"; session: WriteSession; leave: () => void }
  | { kind: "RUNNING"; session: WriteSession; stage: TransferStage }
  | { kind: "RETRYING"; session: WriteSession; cancel: () => void }
  | { kind: "DRAINING"; session: WriteSession }
  | { kind: "SETTLED" };

type Completed = {
  metadata: FileMetadata;
  completion: WriteResult["completion"];
};

type TransferExecutionOptions = {
  id: string;
  storage: { name: string };
  request: WriteRequest;
  operation: WriteOperation<SourceKind, WriteMode>;
  validation: WriteValidation;
  signal: AbortSignal | null;
  timeout: number | null;
  admission: "OPEN" | "CLOSED";
  clock: PorterClock;
  retry: RetryPolicy;
  queue: TransferQueue;
  emit: (build: () => DiagnosticEventInput) => void;
  /** Runs what listeners hear of, and holds back the end of the Porter until it was announced. */
  tell: (run: () => void) => void;
};

export class TransferExecution {
  handle: Transfer;
  // Without the request: the source belongs to the session, never to the
  // handle an application may keep long after the transfer ended.
  #options: Omit<TransferExecutionOptions, "request">;
  #mode: WriteMode;
  // A size the source states was checked at admission, and a report may count
  // more than the file, such as a form's own bytes; only a source that could
  // not state its size is held to the limit by what the adapter reports.
  #reportedLimit: number | null;
  #size: number | null;
  #store: ValueStore<TransferState>;
  #result = createDeferred<TerminalTransferState>();
  #controller = new AbortController();
  #progress: ProgressThrottle;
  #phase: Phase;
  #attempt = 0;
  // A retried chunk may report fewer bytes than before; the bar never goes back.
  #peak = 0;
  #reported: TransferProgress;
  #effect: DestinationEffect = "none";
  // What the provider committed; once set, an attempt only confirms.
  #commit: AdapterCommit | null = null;
  #cleanups: (() => void)[] = [];
  #announced = false;

  constructor({ request, ...options }: TransferExecutionOptions) {
    const { id, storage, clock } = options;
    const now = clock.now();

    this.#options = options;
    this.#mode = request.mode;
    this.#size = request.source.size;
    this.#reportedLimit =
      request.source.size === null ? options.validation.maximum : null;
    this.#phase = { kind: "PENDING", request };
    this.#reported = Object.freeze({
      transferred: 0,
      total: request.source.size,
    });
    this.#store = new ValueStore<TransferState>(
      Object.freeze({
        status: "queued",
        attempt: 0,
        effect: "none",
        progress: this.#reported,
        timestamps: Object.freeze({ created: now, updated: now }),
      }),
    );
    this.#progress = new ProgressThrottle(clock, this.#publishProgress);
    this.handle = Object.freeze({
      id,
      storage,
      key: request.key,
      state: this.#store.observable,
      result: this.#result.promise,
      cancel: () => this.#end({ status: "cancelled" }),
    });
  }

  // Wires the deadline and the signal, then admits on a later turn, so a
  // caller that subscribes right after the write sees every state. A
  // listener of the list may have ended the transfer before this turn.
  start = () => {
    const { clock, signal, timeout } = this.#options;

    if (this.#phase.kind !== "PENDING") {
      return;
    }

    if (timeout !== null) {
      this.#cleanups.push(clock.setTimer(this.#handleDeadline, timeout));
    }

    if (signal !== null) {
      signal.addEventListener("abort", this.handle.cancel, { once: true });
      this.#cleanups.push(() =>
        signal.removeEventListener("abort", this.handle.cancel),
      );
    }

    this.#announce();
    queueMicrotask(this.#admit);
  };

  // A transfer's events begin with its queueing, even when it ended first.
  #announce = () => {
    if (this.#announced) {
      return;
    }

    this.#announced = true;
    this.#options.emit(() => ({
      type: "transfer-queued",
      ...this.#getEventBase(),
    }));
  };

  #admit = () => {
    const phase = this.#phase;

    // Cancelled or timed out before its first turn.
    if (phase.kind !== "PENDING") {
      return;
    }

    if (this.#options.signal?.aborted === true) {
      this.handle.cancel();

      return;
    }

    const refusal = this.#getRefusal(phase.request);

    if (refusal !== null) {
      this.#end({ status: "failed", error: refusal });

      return;
    }

    const session = this.#createSession(phase.request);

    if (session instanceof PorterError) {
      this.#end({ status: "failed", error: session });

      return;
    }

    const leave = this.#options.queue.enqueue((release) =>
      this.#runAttempt(session, release),
    );

    if (leave === null) {
      this.#disposeSession(session);
      this.#end({
        status: "failed",
        error: new PorterError({ code: "QUEUE_FULL" }),
      });

      return;
    }

    // The queue tells its subscribers before it hands back how to leave, and one of them may have ended this transfer.
    if (this.#phase.kind !== "PENDING") {
      leave();
      this.#disposeSession(session);

      return;
    }

    this.#phase = { kind: "QUEUED", session, leave };
  };

  #getRefusal = (request: WriteRequest) => {
    if (this.#options.admission === "CLOSED") {
      return new PorterError({ code: "DISPOSED" });
    }

    const { sources, modes } = this.#options.operation;

    if (
      !sources.includes(request.source.kind) ||
      !modes.includes(request.mode)
    ) {
      return new PorterError({ code: "UNSUPPORTED" });
    }

    return getValidationError(request, this.#options.validation);
  };

  // Creating a session is cold by contract; an adapter that throws anyway
  // fails this one write instead of the turn that admitted it.
  #createSession = (request: WriteRequest) => {
    try {
      return this.#options.operation.createSession(request);
    } catch (thrown) {
      return getPorterError(thrown);
    }
  };

  #runAttempt = async (session: WriteSession, release: () => void) => {
    // The queue tells its subscribers before it starts a job, and one of them may have ended this transfer.
    if (this.#phase.kind !== "QUEUED") {
      return;
    }

    this.#attempt += 1;

    // An attempt after the commit only confirms, so it starts where that is.
    const stage = this.#commit === null ? "preparing" : "finalizing";

    this.#phase = { kind: "RUNNING", session, stage };
    this.#options.emit(() => ({
      type: "attempt-started",
      ...this.#getEventBase(),
    }));

    this.#publish({ status: "running", stage });

    try {
      const completed = await this.#complete(session, this.#attempt);

      if (completed !== null) {
        this.#handleSuccess(completed);
      }
    } catch (thrown) {
      this.#handleFailure(session, getPorterError(thrown));
    }

    // In the turn that published how it ended, so whoever writes at that news finds the slot free.
    this.#releaseAttempt(session);
    release();
  };

  // The file is sent until the provider commits it, once; the adapter's
  // confirmation follows, and a retry after the commit repeats only that.
  #complete = async (
    session: WriteSession,
    attempt: number,
  ): Promise<Completed | null> => {
    // A subscriber that ended the transfer as the attempt started leaves nothing to run.
    if (this.#phase.kind !== "RUNNING") {
      return null;
    }

    const earlier = this.#commit;

    const commit =
      earlier ?? (await session.run(this.#createAttemptContext(attempt)));

    this.#commit = commit;
    this.#effect = "committed";

    const { confirm } = commit;

    if (confirm === undefined) {
      return { metadata: commit.metadata, completion: "provider" };
    }

    // An attempt after the commit began in this stage, and nothing changed since.
    if (earlier === null) {
      this.#enterStage("finalizing");
    }

    if (this.#phase.kind !== "RUNNING") {
      return null;
    }

    const metadata = await confirm({
      signal: this.#controller.signal,
      clock: this.#options.clock,
    });

    return { metadata, completion: "application" };
  };

  // Announced before it is published, and published only while the
  // transfer still runs: a listener may have ended it by then.
  #enterStage = (stage: TransferStage) => {
    const phase = this.#phase;

    if (phase.kind !== "RUNNING") {
      return;
    }

    this.#phase = { ...phase, stage };

    if (phase.stage !== stage) {
      this.#options.emit(() => ({
        type: "stage-entered",
        stage,
        ...this.#getEventBase(),
      }));
    }

    this.#publish({ status: "running", stage });
  };

  // Nothing runs any more. A confirmation is a closure of the adapter's over
  // the source, and the handle may stay in the history for long.
  #settle = () => {
    this.#phase = { kind: "SETTLED" };
    this.#commit = null;
  };

  // Ended while the attempt was in flight: its answer was ignored, and only
  // now is the session done with.
  #releaseAttempt = (session: WriteSession) => {
    if (this.#phase.kind !== "DRAINING") {
      return;
    }

    this.#settle();
    this.#disposeSession(session);
  };

  #createAttemptContext = (attempt: number): AttemptContext => {
    const earlier = this.#effect;

    // A callback from an attempt that already ended moves nothing, nor does one
    // from a run that already committed: only the confirmation is left then.
    const getCurrentRun = () => {
      const phase = this.#phase;

      if (
        phase.kind !== "RUNNING" ||
        this.#attempt !== attempt ||
        this.#commit !== null
      ) {
        return null;
      }

      return phase;
    };

    return Object.freeze({
      signal: this.#controller.signal,
      clock: this.#options.clock,
      stage: (stage: TransferStage) => {
        const run = getCurrentRun();

        if (run === null || run.stage === stage) {
          return;
        }

        this.#enterStage(stage);
      },
      progress: (transferred: number, reported: number | null) => {
        // A value that is no count of bytes says nothing.
        if (getCurrentRun() === null || !isCount(transferred)) {
          return;
        }

        const total =
          reported !== null && isCount(reported) ? reported : this.#size;

        const limit = this.#reportedLimit;
        const size = Math.max(transferred, total ?? 0);

        if (limit !== null && size > limit) {
          this.#end({
            status: "failed",
            error: new PorterError({
              code: "SIZE_LIMIT",
              message: `The file has at least ${size} bytes; at most ${limit} are allowed.`,
            }),
          });

          return;
        }

        this.#peak = Math.max(this.#peak, transferred);

        const sample = Object.freeze({
          transferred: this.#peak,
          // Never less than what was sent: a form counts its own bytes, and a later attempt may count fewer.
          total: total === null ? null : Math.max(total, this.#peak),
        });

        // A state keeps its identity until something changes.
        if (
          sample.transferred === this.#reported.transferred &&
          sample.total === this.#reported.total
        ) {
          return;
        }

        this.#reported = sample;
        this.#progress.report(sample);
      },
      effect: (effect: Exclude<DestinationEffect, "committed">) => {
        const run = getCurrentRun();

        // This attempt's refusal says nothing of an earlier one that may have stored the file.
        if (
          run === null ||
          this.#effect === effect ||
          (effect === "none" && earlier === "unknown")
        ) {
          return;
        }

        this.#effect = effect;
        this.#publish({ status: "running", stage: run.stage });
      },
    });
  };

  #handleSuccess = ({ metadata, completion }: Completed) => {
    if (this.#phase.kind !== "RUNNING") {
      return;
    }

    this.#end({
      status: "succeeded",
      result: Object.freeze({
        key: this.handle.key,
        metadata: copyMetadata(metadata),
        completion,
      }),
    });
  };

  #handleFailure = (session: WriteSession, error: PorterError) => {
    if (this.#phase.kind !== "RUNNING") {
      return;
    }

    this.#options.emit(() => ({
      type: "attempt-failed",
      error: Object.freeze({ code: error.code }),
      effect: this.#effect,
      ...this.#getEventBase(),
    }));

    if (!this.#canRetry(error)) {
      this.#end({ status: "failed", error });

      return;
    }

    const { clock, retry } = this.#options;

    // A provider's wait is a floor: a zero from it never skips the backoff.
    const delay = Math.max(
      error.retryAfter ?? 0,
      getRetryDelay(this.#attempt, retry, () => clock.random()),
    );

    const cancel = clock.setTimer(() => this.#requeue(session), delay);
    const next = Object.freeze({ at: clock.now() + delay });

    // A listener that heard of the failure, or the clock, may have ended the transfer.
    if (this.#phase.kind !== "RUNNING") {
      cancel();

      return;
    }

    this.#phase = { kind: "RETRYING", session, cancel };
    this.#options.emit(() => ({
      type: "retry-scheduled",
      delay,
      ...this.#getEventBase(),
    }));

    this.#publish({ status: "retrying", error, next });
  };

  // An unknown effect is replayed only by an upsert: sending the same bytes
  // to the same key again cannot leave the destination worse than one send.
  // A provider that asks for a longer wait than the application allows ends
  // the transfer rather than parking it.
  #canRetry = (error: PorterError) =>
    this.#attempt < this.#options.retry.attempts &&
    RETRYABLE_ERRORS[error.code] &&
    (this.#effect !== "unknown" || this.#mode === "upsert") &&
    (error.retryAfter ?? 0) <= this.#options.retry.delay.maximum;

  #requeue = (session: WriteSession) => {
    const leave = this.#options.queue.requeue((release) =>
      this.#runAttempt(session, release),
    );

    // The queue tells its subscribers first, and one of them may have ended this transfer, which disposed its session.
    if (this.#phase.kind !== "RETRYING") {
      leave();

      return;
    }

    this.#phase = { kind: "QUEUED", session, leave };
    this.#publish({ status: "queued" });
  };

  #handleDeadline = () => {
    this.#end({
      status: "failed",
      error: new PorterError({ code: "TIMEOUT" }),
    });
  };

  // The one place a transfer ends, exactly once. Whoever hears of it, also as it leaves the queue, may dispose the Porter before the end is announced.
  #end = (variant: TerminalVariant) =>
    this.#options.tell(() => this.#endOnce(variant));

  #endOnce = (variant: TerminalVariant) => {
    const phase = this.#phase;

    if (phase.kind === "DRAINING" || phase.kind === "SETTLED") {
      return;
    }

    if (phase.kind === "RUNNING") {
      this.#phase = { kind: "DRAINING", session: phase.session };
    } else {
      this.#settle();
    }

    // A finished write is never aborted: an adapter may clean up on abort,
    // and a successful upload has nothing left to clean.
    if (variant.status !== "succeeded") {
      this.#controller.abort();
    }

    for (const cleanup of this.#cleanups.splice(0)) {
      cleanup();
    }

    if (phase.kind === "QUEUED") {
      phase.leave();
      this.#disposeSession(phase.session);
    }

    if (phase.kind === "RETRYING") {
      phase.cancel();
      this.#disposeSession(phase.session);
    }

    const state = this.#getTerminalState(variant);

    this.#store.set(state);
    this.#result.resolve(state);
    this.#emitEnd(state);
  };

  #getTerminalState = (variant: TerminalVariant): TerminalTransferState => {
    const base = this.#getBase();

    if (variant.status === "succeeded") {
      return Object.freeze({
        ...base,
        ...variant,
        progress: getCompleteProgress(base.progress),
        effect: "committed",
      });
    }

    return Object.freeze({ ...base, ...variant });
  };

  #emitEnd = (state: TerminalTransferState) => {
    this.#announce();

    if (state.status === "succeeded") {
      this.#options.emit(() => ({
        type: "transfer-succeeded",
        completion: state.result.completion,
        ...this.#getEventBase(),
      }));

      return;
    }

    if (state.status === "failed") {
      this.#options.emit(() => ({
        type: "transfer-failed",
        error: Object.freeze({ code: state.error.code }),
        effect: state.effect,
        ...this.#getEventBase(),
      }));

      return;
    }

    this.#options.emit(() => ({
      type: "transfer-cancelled",
      effect: state.effect,
      ...this.#getEventBase(),
    }));
  };

  #disposeSession = (session: WriteSession) => {
    callContained(
      () => session.dispose?.(),
      () => {
        this.#options.emit(() => ({
          type: "cleanup-failed",
          ...this.#getEventBase(),
        }));
      },
    );
  };

  #publish = (variant: ActiveVariant) => {
    this.#set(Object.freeze({ ...this.#getBase(), ...variant }));
  };

  #publishProgress = (progress: TransferProgress) => {
    this.#set(
      Object.freeze({
        ...this.#store.get(),
        progress,
        timestamps: this.#getTimestamps(),
      }),
    );
  };

  // A listener that heard of the event before, or the clock that was asked for the time, may have ended the transfer, and its terminal state stands.
  #set = (state: TransferState) => {
    if (this.#phase.kind === "DRAINING" || this.#phase.kind === "SETTLED") {
      return;
    }

    this.#store.set(state);
  };

  #getBase = (): TransferBase =>
    Object.freeze({
      attempt: this.#attempt,
      effect: this.#effect,
      progress: this.#progress.take() ?? this.#store.get().progress,
      timestamps: this.#getTimestamps(),
    });

  #getTimestamps = () =>
    Object.freeze({
      created: this.#store.get().timestamps.created,
      updated: this.#options.clock.now(),
    });

  #getEventBase = () => ({
    storage: this.#options.storage,
    transfer: Object.freeze({ id: this.handle.id, attempt: this.#attempt }),
  });
}
