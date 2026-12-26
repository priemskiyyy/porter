import type { ObservedPorter } from "src/types/ObservedPorter";

/**
 * What `PorterDevtools` is built from: the Porter to observe, and how the
 * panel starts.
 *
 * @example
 * ```ts
 * const options: PorterDevtoolsOptions = { porter, initialIsOpen: true, maxEvents: 500 };
 * ```
 */
export type PorterDevtoolsOptions = {
  /** The Porter to inspect. Only its `diagnostics` are ever read. */
  porter: ObservedPorter;
  /** Opens the panel until the user first opens, closes, docks or resizes it; later visits restore what they left. */
  initialIsOpen?: boolean | undefined;
  /** Events kept in memory, 200 by default, clamped to 1 to 1,000. */
  maxEvents?: number | undefined;
};
