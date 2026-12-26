import { Porter, source } from "@priemskiyyy/porter";
import type {
  SourceKind,
  StorageAdapter,
  TerminalTransferState,
  Transfer,
  TransferProgress,
  WriteMode,
  WriteOperation,
} from "@priemskiyyy/porter";
import type { ConformanceReport } from "@priemskiyyy/porter/testing";

type WritableStorage = StorageAdapter<
  object | null,
  { write: WriteOperation<SourceKind, WriteMode> }
>;

/** The name every scenario writes, under a namespace of its own. */
export const NOTE = "note.txt";

/** The first version a scenario writes to a key. */
export const FIRST = "Porter integration, first version";

/** The second version a scenario writes to the same key. */
export const SECOND = "second";

/** How a transfer ended, as plain data that survives `page.evaluate`. */
export const summarize = (outcome: TerminalTransferState) => ({
  status: outcome.status,
  effect: outcome.effect,
  attempt: outcome.attempt,
  completion: outcome.status === "succeeded" ? outcome.result.completion : null,
  code: outcome.status === "failed" ? outcome.error.code : null,
});

/** Every progress a transfer published, and how it ended. */
export const settle = async (transfer: Transfer) => {
  const progress: TransferProgress[] = [];

  const stop = transfer.state.subscribe(() => {
    progress.push(transfer.state.get().progress);
  });

  const outcome = await transfer.result;

  stop();

  return { outcome, progress };
};

type WriteOnceOptions = {
  mode: WriteMode;
  contentType?: string | undefined;
  /** Porter's attempts per write, its default of 3 unless set. */
  attempts?: number | undefined;
};

/** Writes `bytes` to the note through a Porter of its own, and settles. */
export const writeOnce = async (
  storage: WritableStorage,
  bytes: Uint8Array,
  { mode, contentType = "text/plain", attempts }: WriteOnceOptions,
) => {
  const porter = new Porter({
    storages: { target: storage },
    retry: { attempts },
  });

  try {
    return await settle(
      porter
        .storage("target")
        .file(NOTE)
        .write(source.bytes(bytes, { name: NOTE, contentType }), { mode }),
    );
  } finally {
    porter.dispose();
  }
};

/** Writes the first version to the note in `mode`, then the second. */
export const writeTwice = async (storage: WritableStorage, mode: WriteMode) => {
  const first = await writeOnce(storage, encode(FIRST), { mode });
  const second = await writeOnce(storage, encode(SECOND), { mode });

  return {
    first: summarize(first.outcome),
    second: summarize(second.outcome),
  };
};

// An Error does not survive page.evaluate, so a failure travels as its chain of messages.
const getMessages = (error: Error) => {
  const messages = [error.message];
  let cause = error.cause;

  while (cause instanceof Error) {
    messages.push(cause.message);
    cause = cause.cause;
  }

  return messages;
};

/** A conformance suite's answer, or why it failed. */
export const runSuite = async (suite: Promise<ConformanceReport>) => {
  try {
    const { passed } = await suite;

    return { passed: [...passed], failure: null };
  } catch (error) {
    if (!(error instanceof Error)) {
      throw error;
    }

    return { passed: [], failure: getMessages(error) };
  }
};

/** A text as UTF-8 bytes. */
export const encode = (text: string) => new TextEncoder().encode(text);

/** Stored bytes as text, or `null` for none. */
export const decode = (bytes: Uint8Array | null) => {
  if (bytes === null) {
    return null;
  }

  return new TextDecoder().decode(bytes);
};

/** Random bytes, which no reordered or repeated part can match. */
export const createRandomBytes = (size: number) => {
  const bytes = new Uint8Array(size);

  // getRandomValues fills at most 65,536 bytes per call.
  for (let offset = 0; offset < size; offset += 65_536) {
    crypto.getRandomValues(bytes.subarray(offset, offset + 65_536));
  }

  return bytes;
};

/** The SHA-256 of some bytes, in hex, or `null` for none. */
export const getSha256 = async (bytes: Uint8Array<ArrayBuffer> | null) => {
  if (bytes === null) {
    return null;
  }

  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));

  return [...digest].map((byte) => byte.toString(16).padStart(2, "0")).join("");
};
