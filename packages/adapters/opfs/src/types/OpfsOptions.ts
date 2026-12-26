import type { StorageManagerLike } from "src/types/StorageManagerLike";

/**
 * Which files an OPFS storage owns: one folder at the root of the origin
 * private file system, `porter` by default.
 *
 * @example
 * ```ts
 * const drafts = opfs({ sdk: navigator.storage, directory: "drafts" });
 * ```
 */
export type OpfsOptions<TSdk extends StorageManagerLike> = {
  sdk: TSdk;
  /** One folder name at the root of the origin private file system: not empty, `.` or `..`, and with no slash, backslash or control character. */
  directory?: string | undefined;
};
