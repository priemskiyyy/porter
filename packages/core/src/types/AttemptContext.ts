import type { DestinationEffect } from "src/types/DestinationEffect";
import type { OperationContext } from "src/types/OperationContext";
import type { TransferStage } from "src/types/TransferStage";

/**
 * What one attempt of a write reports through. Porter ignores every call made
 * after the attempt ended, so a late SDK callback cannot move a newer attempt.
 *
 * @example
 * ```ts
 * const run = async ({ signal, effect, progress, stage }: AttemptContext) => {
 *   stage("transferring");
 *
 *   if (signal.aborted) {
 *     throw new PorterError({ code: "CANCELLED" });
 *   }
 *
 *   effect("unknown");
 *
 *   const receipt = await send((sent, total) => progress(sent, total));
 *
 *   return { metadata: getMetadata(receipt) };
 * };
 * ```
 */
export type AttemptContext = OperationContext & {
  stage: (stage: TransferStage) => void;
  /** Bytes sent so far. The published number never goes back, across attempts too. */
  progress: (transferred: number, total: number | null) => void;
  /**
   * Call `unknown` before the first byte that could change the destination
   * leaves, and `none` again when the provider answered that it kept nothing.
   * The commit is `run` resolving, and it is never taken back. A `none` never
   * clears the `unknown` an earlier attempt left. Porter decides what is safe
   * to retry from the last effect reported.
   */
  effect: (effect: Exclude<DestinationEffect, "committed">) => void;
};
