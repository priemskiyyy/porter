import type { ObservableValue } from "src/types/ObservableValue";
import type { PorterDiagnostics } from "src/types/PorterDiagnostics";
import type { PorterOptions } from "src/types/PorterOptions";
import type { Storages } from "src/types/Storages";
import type { StorageScope } from "src/types/StorageScope";
import type { Transfer } from "src/types/Transfer";
import { freezeList } from "src/utils/common/freezeList";
import {
  DEFAULT_ATTEMPTS,
  DEFAULT_CONCURRENCY,
  DEFAULT_HISTORY,
  DEFAULT_QUEUE_CAPACITY,
  DEFAULT_RETRY_BASE,
  DEFAULT_RETRY_MAXIMUM,
  MAXIMUM_TIMER,
} from "src/utils/constants/defaults";
import { bindClock } from "src/utils/internal/clock/bindClock";
import { createSystemClock } from "src/utils/internal/clock/createSystemClock";
import { createStorageScope } from "src/utils/internal/files/createStorageScope";
import { getStorageSummary } from "src/utils/internal/files/getStorageSummary";
import { getCountOption } from "src/utils/internal/options/getCountOption";
import { Runtime } from "src/utils/internal/runtime/Runtime";
import { PorterError } from "src/utils/PorterError";

/**
 * Owns the named storages of one application or account, the queue their
 * writes wait in, and the transfers it lists. Constructing one performs no
 * I/O and opens no storage. Options that cannot work throw `PorterError` with
 * `INVALID_CONFIGURATION`.
 *
 * @example
 * ```ts
 * const porter = new Porter({
 *   storages: { drafts: memory() },
 *   limits: { concurrency: 2 },
 * });
 *
 * const transfer = porter
 *   .storage("drafts")
 *   .file("hello.txt")
 *   .write(source.bytes(new TextEncoder().encode("Hello")), { mode: "create" });
 * ```
 */
// Invariant: a Porter of other storages is another Porter, never this one.
export class Porter<in out TStorages extends Storages> {
  #storages: TStorages;
  #runtime: Runtime;

  constructor({ storages, limits, retry, clock }: PorterOptions<TStorages>) {
    this.#storages = Object.freeze({ ...storages });
    this.#runtime = new Runtime({
      clock: clock === undefined ? createSystemClock() : bindClock(clock),
      concurrency: getCountOption(limits?.concurrency, {
        name: "limits.concurrency",
        minimum: 1,
        fallback: DEFAULT_CONCURRENCY,
      }),
      capacity: getCountOption(limits?.queue, {
        name: "limits.queue",
        minimum: 0,
        fallback: DEFAULT_QUEUE_CAPACITY,
      }),
      history: getCountOption(limits?.history, {
        name: "limits.history",
        minimum: 0,
        fallback: DEFAULT_HISTORY,
      }),
      retry: Object.freeze({
        attempts: getCountOption(retry?.attempts, {
          name: "retry.attempts",
          minimum: 1,
          fallback: DEFAULT_ATTEMPTS,
        }),
        delay: Object.freeze({
          base: getCountOption(retry?.delay?.base, {
            name: "retry.delay.base",
            minimum: 0,
            maximum: MAXIMUM_TIMER,
            fallback: DEFAULT_RETRY_BASE,
          }),
          maximum: getCountOption(retry?.delay?.maximum, {
            name: "retry.delay.maximum",
            minimum: 0,
            maximum: MAXIMUM_TIMER,
            fallback: DEFAULT_RETRY_MAXIMUM,
          }),
        }),
      }),
      storages: freezeList(
        Object.entries(storages).map(([name, adapter]) =>
          getStorageSummary(name, adapter),
        ),
      ),
    });
    this.transfers = this.#runtime.transfers;
    this.diagnostics = this.#runtime.diagnostics;
  }

  /**
   * Every running transfer and the ended ones that ended last, in the order
   * they were written. The list changes when a transfer is added or drops out
   * of the history; each transfer's own state changes on its own.
   *
   * @example
   * ```ts
   * const stop = porter.transfers.subscribe(() => renderQueue(porter.transfers.get()));
   * ```
   */
  transfers: ObservableValue<Transfer[]>;

  /**
   * What Porter is doing, for logs and devtools, without keys, URLs or bytes.
   *
   * @example
   * ```ts
   * const { queue } = porter.diagnostics.get();
   * ```
   */
  diagnostics: PorterDiagnostics;

  /**
   * The root of one named storage. A name that was never configured is a type
   * error, and throws `INVALID_CONFIGURATION` for a caller the types missed.
   *
   * @example
   * ```ts
   * const avatars = porter.storage("uploads").scope("avatars");
   * ```
   */
  storage = <TName extends keyof TStorages & string>(
    name: TName,
  ): StorageScope<TStorages[TName]["operations"]> => {
    // An inherited name such as "constructor" is no storage.
    const adapter = Object.hasOwn(this.#storages, name)
      ? this.#storages[name]
      : undefined;

    if (adapter === undefined) {
      throw new PorterError({
        code: "INVALID_CONFIGURATION",
        message: `Porter has no storage named "${name}".`,
      });
    }

    return createStorageScope(
      {
        runtime: this.#runtime,
        storage: Object.freeze({ name }),
        operations: adapter.operations,
      },
      [],
    );
  };

  /**
   * Cancels every transfer and operation, synchronously, and admits no more:
   * a later write fails with `DISPOSED`. It never closes an adapter's SDK.
   * Calling it again does nothing.
   *
   * @example
   * ```ts
   * porter.dispose();
   * ```
   */
  dispose = (): void => {
    this.#runtime.dispose();
  };
}
