/**
 * A reactive value to read through `current`, inside a template, a `$derived`
 * or an `$effect`.
 *
 * @example
 * ```ts
 * const state: ReadableValue<TransferState | null> = useTransfer(() => transfer);
 * ```
 */
export type ReadableValue<TValue> = { current: TValue };
