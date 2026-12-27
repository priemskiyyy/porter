import type { PorterError } from "src/utils/PorterError";

/**
 * What `access()` answers: a URI an image or a player can load, until it
 * expires. `release` frees what the URI holds, such as an object URL; calling
 * it twice is harmless, and it never throws. `access()` never rejects.
 *
 * @example
 * ```ts
 * const answer = await file.access();
 *
 * if (answer.status === "granted") {
 *   image.src = answer.uri;
 * }
 * ```
 */
export type AccessResult =
  | {
      status: "granted";
      uri: string;
      /** Epoch milliseconds after which the URI stops working, when it does. */
      expires: { at: number } | null;
      release: () => void;
    }
  | { status: "missing" }
  | { status: "failed"; error: PorterError };
