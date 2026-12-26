import type { Porter, Storages } from "@priemskiyyy/porter";

/**
 * Declaration-merging target that types every export of this package with the
 * application's Porter. Augment it once, next to the Porter:
 *
 * @example
 * ```ts
 * declare module "@priemskiyyy/porter-svelte" {
 *   interface Register {
 *     porter: typeof porter;
 *   }
 * }
 * ```
 */
export interface Register {}

/**
 * The registered Porter. Unregistered, it is the untyped Porter, which a
 * Porter typed by its own storages cannot be assigned to, so registration
 * cannot be forgotten.
 *
 * @example
 * ```ts
 * const porter: RegisteredPorter = usePorter().current;
 * ```
 */
export type RegisteredPorter = Register extends {
  porter: Porter<infer TStorages extends Storages>;
}
  ? Porter<TStorages>
  : Porter<Storages>;
