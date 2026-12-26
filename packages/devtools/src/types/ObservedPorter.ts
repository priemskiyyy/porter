import type { Porter, Storages } from "@priemskiyyy/porter";

/**
 * All the panel ever touches of a Porter. Typing it this narrowly is what
 * keeps the panel passive: any Porter fits, and so does `{ diagnostics }`.
 *
 * @example
 * ```ts
 * const observed: ObservedPorter = { diagnostics: porter.diagnostics };
 * ```
 */
export type ObservedPorter = Pick<Porter<Storages>, "diagnostics">;
