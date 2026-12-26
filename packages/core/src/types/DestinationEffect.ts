/**
 * What a transfer did to its destination, as far as Porter knows. `none`: no
 * byte left for the provider. `unknown`: bytes may have arrived, and nothing
 * confirmed or ruled out a commit. `committed`: the provider acknowledged the
 * write. Cancelling never turns `unknown` back into `none`.
 *
 * @example
 * ```ts
 * if (state.status === "cancelled" && state.effect === "unknown") {
 *   warn("The file may still have been saved.");
 * }
 * ```
 */
export type DestinationEffect = "none" | "unknown" | "committed";
