import type { PorterClock } from "src/types/PorterClock";
import type { Storages } from "src/types/Storages";

/**
 * What one Porter owns: its named storages, and how many writes run, wait and
 * stay listed. Every field is read once, at construction.
 *
 * @example
 * ```ts
 * const options: PorterOptions<{ drafts: MemoryStorage }> = {
 *   storages: { drafts: memory() },
 *   limits: { concurrency: 2 },
 *   retry: { attempts: 5 },
 * };
 * ```
 */
export type PorterOptions<TStorages extends Storages> = {
  storages: TStorages;
  limits?:
    | {
        /** Writes running at once, 3 by default. Reads never take a slot. */
        concurrency?: number | undefined;
        /** Writes waiting for a slot before another fails with `QUEUE_FULL`, 1,000 by default; 0 runs only what a free slot takes. */
        queue?: number | undefined;
        /** Ended transfers kept in `porter.transfers`, 50 by default. */
        history?: number | undefined;
      }
    | undefined;
  retry?:
    | {
        /** Attempts per write, the first included, 3 by default; 1 turns retrying off. */
        attempts?: number | undefined;
        /** Full-jitter exponential backoff in milliseconds, from 500 up to 30,000 by default. A provider asking for a longer wait than `maximum` ends the write. */
        delay?:
          | { base?: number | undefined; maximum?: number | undefined }
          | undefined;
      }
    | undefined;
  /** The time, timers and randomness, those of the platform by default. A class instance works: Porter calls each method on it. */
  clock?: PorterClock | undefined;
};
