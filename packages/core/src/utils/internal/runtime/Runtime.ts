import type { OperationAnswer } from "src/types/internal/OperationAnswer";
import type { OperationName } from "src/types/internal/OperationName";
import type { RetryPolicy } from "src/types/internal/RetryPolicy";
import type { OperationContext } from "src/types/OperationContext";
import type { OperationOptions } from "src/types/OperationOptions";
import type { PorterClock } from "src/types/PorterClock";
import type { PorterDiagnostics } from "src/types/PorterDiagnostics";
import type { PorterSnapshot } from "src/types/PorterSnapshot";
import type { Source } from "src/types/Source";
import type { SourceKind } from "src/types/SourceKind";
import type { StorageSummary } from "src/types/StorageSummary";
import type { Transfer } from "src/types/Transfer";
import type { WriteMode } from "src/types/WriteMode";
import type { WriteOperation } from "src/types/WriteOperation";
import type { WriteOptions } from "src/types/WriteOptions";
import { freezeList } from "src/utils/common/freezeList";
import { Diagnostics } from "src/utils/internal/diagnostics/Diagnostics";
import { getTransferSummary } from "src/utils/internal/diagnostics/getTransferSummary";
import { PendingOperation } from "src/utils/internal/operations/PendingOperation";
import { getDuration } from "src/utils/internal/options/getDuration";
import { getWriteRequest } from "src/utils/internal/transfers/getWriteRequest";
import { getWriteValidation } from "src/utils/internal/transfers/getWriteValidation";
import { TransferExecution } from "src/utils/internal/transfers/TransferExecution";
import { TransferQueue } from "src/utils/internal/transfers/TransferQueue";
import { TransferRegistry } from "src/utils/internal/transfers/TransferRegistry";
import { PorterError } from "src/utils/PorterError";

type RuntimeOptions = {
  clock: PorterClock;
  concurrency: number;
  capacity: number;
  history: number;
  retry: RetryPolicy;
  storages: StorageSummary[];
};

// Owns everything one Porter runs: the queue, the listed transfers, the
// operations in flight and the diagnostics about all of them.
export class Runtime {
  #options: RuntimeOptions;
  #state: "ACTIVE" | "DISPOSED" = "ACTIVE";
  #sequence = 0;
  #aborts = new Set<() => void>();
  #diagnostics: Diagnostics;
  #queue: TransferQueue;
  #registry: TransferRegistry;

  constructor(options: RuntimeOptions) {
    this.#options = options;
    this.#diagnostics = new Diagnostics({
      clock: options.clock,
      getSnapshot: this.#getSnapshot,
    });
    this.#queue = new TransferQueue({
      concurrency: options.concurrency,
      capacity: options.capacity,
      onChange: this.#diagnostics.invalidate,
    });
    this.#registry = new TransferRegistry({
      history: options.history,
      onChange: this.#diagnostics.invalidate,
    });
    this.transfers = this.#registry.transfers;
    this.diagnostics = this.#diagnostics.view;
  }

  transfers: TransferRegistry["transfers"];

  diagnostics: PorterDiagnostics;

  write = (
    storage: { name: string },
    operation: WriteOperation<SourceKind, WriteMode>,
    key: string,
    source: Source,
    options: WriteOptions,
  ): Transfer => {
    const timeout = getDuration(options.timeout, "timeout");
    const validation = getWriteValidation(options.validation);

    this.#sequence += 1;

    const execution = new TransferExecution({
      id: this.#sequence.toString(),
      storage,
      request: getWriteRequest(key, source, options),
      operation,
      validation,
      signal: options.signal ?? null,
      timeout,
      admission: this.#state === "ACTIVE" ? "OPEN" : "CLOSED",
      clock: this.#options.clock,
      retry: this.#options.retry,
      queue: this.#queue,
      emit: this.#diagnostics.emit,
      tell: this.#diagnostics.tell,
    });

    this.#registry.add(execution.handle);
    execution.start();

    return execution.handle;
  };

  operate = <TValue>(
    storage: { name: string },
    operation: OperationName,
    { signal, timeout }: OperationOptions,
    run: (context: OperationContext) => Promise<TValue>,
    discard: (value: TValue) => void = () => {},
  ): Promise<OperationAnswer<TValue>> => {
    const deadline = getDuration(timeout, "timeout");

    if (this.#state === "DISPOSED") {
      return this.#refuse("DISPOSED", storage, operation);
    }

    if (signal?.aborted === true) {
      return this.#refuse("CANCELLED", storage, operation);
    }

    const pending = new PendingOperation({
      run,
      clock: this.#options.clock,
      signal: signal ?? null,
      timeout: deadline,
      discard,
      onAnswer: (answer) => {
        this.#aborts.delete(abort);
        this.#report(storage, operation, answer);
      },
    });

    const abort = () => pending.abort("DISPOSED");

    this.#aborts.add(abort);
    pending.start();

    return pending.answer;
  };

  // What it ends is announced first, and the end of the Porter last.
  dispose = () => {
    if (this.#state === "DISPOSED") {
      return;
    }

    this.#state = "DISPOSED";

    for (const transfer of this.#registry.transfers.get()) {
      transfer.cancel();
    }

    for (const abort of [...this.#aborts]) {
      abort();
    }

    this.#diagnostics.invalidate();
    this.#diagnostics.emitLast(() => ({ type: "porter-disposed" }));
  };

  #refuse = (
    code: "DISPOSED" | "CANCELLED",
    storage: { name: string },
    operation: OperationName,
  ): Promise<OperationAnswer<never>> => {
    const answer: OperationAnswer<never> = Object.freeze({
      status: "failed",
      error: new PorterError({ code }),
    });

    this.#report(storage, operation, answer);

    return Promise.resolve(answer);
  };

  #report = <TValue>(
    storage: { name: string },
    operation: OperationName,
    answer: OperationAnswer<TValue>,
  ) => {
    if (answer.status !== "failed") {
      return;
    }

    this.#diagnostics.emit(() => ({
      type: "operation-failed",
      storage,
      operation,
      error: Object.freeze({ code: answer.error.code }),
    }));
  };

  #getSnapshot = (): PorterSnapshot =>
    Object.freeze({
      state: this.#state === "ACTIVE" ? "active" : "disposed",
      storages: this.#options.storages,
      transfers: freezeList(
        this.#registry.transfers.get().map(getTransferSummary),
      ),
      queue: this.#queue.getLoad(),
    });
}
