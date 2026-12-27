/** What the vault says when it did not take a file. */
export class VaultError extends Error {
  /** The HTTP status, or 0 when the connection was lost and no answer came. */
  status: number;
  /** After a 429: how many seconds the vault asks to wait. */
  waitSeconds: number | null;

  constructor(status: number, waitSeconds: number | null = null) {
    super(`vault: request to /v2/objects failed (${status})`);
    this.name = "VaultError";
    this.status = status;
    this.waitSeconds = waitSeconds;
  }
}

/** The SDK of the vault that keeps our photos. The company behind it wrote it, so it stays as it is. */
export type Vault = {
  /**
   * Sends a file. Rejects with a VaultError.
   *
   * - 401, 403: not allowed. 409: `overwrite` is false and the key is taken. 413: too large.
   * - 429: too many requests. 500 to 599: the vault has a problem.
   * - The vault is full: it keeps the beginning of the file and resolves. `kept` says how many bytes.
   * - An aborted signal rejects with a DOMException.
   */
  put: (
    key: string,
    bytes: Uint8Array<ArrayBuffer>,
    options: {
      overwrite: boolean;
      type: string | null;
      signal: AbortSignal;
      onSent: (bytes: number) => void;
    },
  ) => Promise<{ kept: number; savedAt: string }>;
};
