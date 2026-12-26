/**
 * What every file operation takes: a signal that cancels it and a deadline in
 * milliseconds. A write's deadline covers its time in the queue and every
 * retry.
 *
 * @example
 * ```ts
 * const options: OperationOptions = { signal: controller.signal, timeout: 30_000 };
 * ```
 */
export type OperationOptions = {
  signal?: AbortSignal | undefined;
  timeout?: number | undefined;
};
