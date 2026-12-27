/**
 * What an adapter's `access` answers for a file that exists.
 *
 * @example
 * ```ts
 * const access: AdapterAccess = { uri: signedUrl, expires: { at: expiresAt } };
 * ```
 */
export type AdapterAccess = {
  uri: string;
  expires: { at: number } | null;
  /** Frees what the URI holds, such as an object URL. Porter calls it once at most, and reports an error of it as that of a listener. */
  release?: (() => void) | undefined;
};
