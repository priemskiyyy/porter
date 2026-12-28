import type { ConformanceReport } from "src/testing/types/ConformanceReport";
import type { StorageAdapterHarness } from "src/testing/types/StorageAdapterHarness";
import type { FullFile } from "src/types/internal/FullFile";
import type { StorageOperations } from "src/types/StorageOperations";
import type { TransferState } from "src/types/TransferState";
import type { WriteMode } from "src/types/WriteMode";
import { freezeList } from "src/utils/common/freezeList";
import { createSystemClock } from "src/utils/internal/clock/createSystemClock";
import { createFile } from "src/utils/internal/files/createFile";
import { Runtime } from "src/utils/internal/runtime/Runtime";

type Subject = {
  harness: StorageAdapterHarness;
  runtime: Runtime;
  operations: StorageOperations;
  file: (key: string) => FullFile;
  write: (
    file: FullFile,
    bytes: Uint8Array,
    mode: WriteMode,
  ) => ReturnType<FullFile["write"]>;
};

type Check = {
  name: string;
  applies: (
    operations: StorageOperations,
    harness: StorageAdapterHarness,
  ) => boolean;
  run: (subject: Subject) => Promise<void>;
};

const assert: (condition: boolean, message: string) => asserts condition = (
  condition,
  message,
) => {
  if (!condition) {
    throw new Error(message);
  }
};

const HINTS = Object.freeze({
  name: "conformance.txt",
  contentType: "text/plain",
});

const FIRST = new TextEncoder().encode("Porter conformance, first version");
const SECOND = new TextEncoder().encode("second");
const EMPTY = new Uint8Array(0);

const getMode = (operations: StorageOperations): WriteMode => {
  if (operations.write?.modes.includes("upsert") === true) {
    return "upsert";
  }

  return "create";
};

const isEqual = (left: Uint8Array, right: Uint8Array) =>
  left.length === right.length &&
  left.every((byte, index) => byte === right[index]);

const hasWrite = (operations: StorageOperations) =>
  operations.write !== undefined;

const isMissing = async (file: FullFile, operations: StorageOperations) => {
  if (operations.stat !== undefined) {
    return (await file.stat()).status === "missing";
  }

  return (await file.bytes({ size: { maximum: 1_024 } })).status === "missing";
};

const canInspect = (operations: StorageOperations) =>
  operations.read !== undefined || operations.stat !== undefined;

// What a key holds: its bytes where the adapter reads, else only its size.
const holds = async (
  file: FullFile,
  operations: StorageOperations,
  expected: Uint8Array,
) => {
  if (operations.read !== undefined) {
    const answer = await file.bytes({ size: { maximum: 1_024 } });

    return answer.status === "found" && isEqual(answer.value, expected);
  }

  const answer = await file.stat();

  return answer.status === "found" && answer.metadata.size === expected.length;
};

// Settles once no attempt is in flight, so an adapter that ignored an abort
// has had every chance to act on it.
const waitForIdle = (runtime: Runtime) =>
  new Promise<void>((resolve) => {
    const check = () => {
      if (runtime.diagnostics.get().queue.running > 0) {
        return;
      }

      stop();
      resolve();
    };

    const stop = runtime.diagnostics.subscribe(check);

    check();
  });

const hasBegun = (state: TransferState) =>
  state.status === "running" &&
  (state.stage !== "preparing" ||
    state.effect !== "none" ||
    state.progress.transferred > 0);

// Cancels a write from inside of the listener that hears its next state, once
// it told this many since it began to transfer. Answers whether it got so far.
const cancelAfter = async (
  { file, write, operations, runtime }: Subject,
  count: number,
) => {
  const target = file(`interrupted-${count}.txt`);
  const transfer = write(target, FIRST, getMode(operations));
  let told = 0;
  let cancelled = false;

  const stop = transfer.state.subscribe(() => {
    if (cancelled || !hasBegun(transfer.state.get())) {
      return;
    }

    if (told === count) {
      cancelled = true;
      transfer.cancel();

      return;
    }

    told += 1;
  });

  const outcome = await transfer.result;

  stop();
  await waitForIdle(runtime);

  // An effect of unknown owns up to a write that got past the cancel.
  if (outcome.status === "cancelled" && outcome.effect === "none") {
    assert(
      await isMissing(target, operations),
      "A write that ended cancelled with no effect still stored the file.",
    );
  }

  return cancelled;
};

// Each check runs against its own adapter and Porter runtime, so no check can
// pass on what another one left behind.
const CHECKS: Check[] = [
  {
    name: "constructing the adapter calls the provider nothing",
    applies: () => true,
    run: async ({ harness }) => {
      assert(
        harness.calls() === 0,
        "The adapter called its provider while being constructed.",
      );
    },
  },
  {
    name: "a write succeeds with a committed effect and progress within its total",
    applies: hasWrite,
    run: async ({ file, write, operations }) => {
      const transfer = write(file("written.txt"), FIRST, getMode(operations));
      const progress: { transferred: number; total: number | null }[] = [];

      const stop = transfer.state.subscribe(() => {
        progress.push(transfer.state.get().progress);
      });

      const outcome = await transfer.result;

      stop();
      assert(
        outcome.status === "succeeded",
        `The write ended ${outcome.status}.`,
      );
      assert(
        outcome.effect === "committed",
        "A successful write must be committed.",
      );
      assert(
        progress.every(
          ({ transferred, total }) => total === null || transferred <= total,
        ),
        "A progress update exceeded its total.",
      );
    },
  },
  {
    name: "a written file stats with its size and content type",
    applies: (operations) =>
      hasWrite(operations) && operations.stat !== undefined,
    run: async ({ file, write, operations }) => {
      const target = file("stat.txt");

      await write(target, FIRST, getMode(operations)).result;

      const answer = await target.stat();

      assert(answer.status === "found", `stat answered ${answer.status}.`);
      assert(
        answer.metadata.size === FIRST.length,
        "stat reported the wrong size.",
      );
      assert(
        answer.metadata.contentType === null ||
          answer.metadata.contentType.startsWith("text/plain"),
        "stat reported another content type than the one written.",
      );
    },
  },
  {
    name: "a written file reads back byte for byte",
    applies: (operations) =>
      hasWrite(operations) && operations.read !== undefined,
    run: async ({ file, write, operations }) => {
      const target = file("read.txt");

      await write(target, FIRST, getMode(operations)).result;

      const answer = await target.bytes({ size: { maximum: 1_024 } });

      assert(answer.status === "found", `bytes answered ${answer.status}.`);
      assert(
        isEqual(answer.value, FIRST),
        "The bytes read back differ from those written.",
      );
    },
  },
  {
    name: "an empty file writes and reads back",
    applies: (operations) => hasWrite(operations) && canInspect(operations),
    run: async ({ file, write, operations }) => {
      const target = file("empty.txt");
      const outcome = await write(target, EMPTY, getMode(operations)).result;

      assert(
        outcome.status === "succeeded",
        `Writing an empty file ended ${outcome.status}.`,
      );
      assert(
        await holds(target, operations, EMPTY),
        "The empty file did not read back empty.",
      );
    },
  },
  {
    name: "a key inside a scope nests there and never collides with a flat key",
    applies: (operations) => hasWrite(operations) && canInspect(operations),
    run: async ({ file, write, operations }) => {
      const nested = file("folder/inner/nested.txt");
      const flat = file("folder-inner-nested.txt");

      await write(nested, FIRST, getMode(operations)).result;
      await write(flat, SECOND, getMode(operations)).result;

      assert(
        await holds(nested, operations, FIRST),
        "A file inside a scope did not read back what was written there.",
      );
      assert(
        await holds(flat, operations, SECOND),
        "A file beside a scope did not read back what was written there.",
      );
    },
  },
  {
    name: "create refuses an existing file with ALREADY_EXISTS and keeps it",
    applies: (operations) =>
      operations.write?.modes.includes("create") === true &&
      canInspect(operations),
    run: async ({ file, write, operations }) => {
      const target = file("create.txt");

      await write(target, FIRST, "create").result;

      const outcome = await write(target, SECOND, "create").result;

      assert(
        outcome.status === "failed" && outcome.error.code === "ALREADY_EXISTS",
        `A second create ended ${outcome.status} instead of failing with ALREADY_EXISTS.`,
      );
      assert(
        await holds(target, operations, FIRST),
        "A refused create changed the file.",
      );
    },
  },
  {
    name: "upsert replaces an existing file",
    applies: (operations) =>
      operations.write?.modes.includes("upsert") === true &&
      canInspect(operations),
    run: async ({ file, write, operations }) => {
      const target = file("upsert.txt");

      await write(target, FIRST, "upsert").result;

      const outcome = await write(target, SECOND, "upsert").result;

      assert(
        outcome.status === "succeeded",
        `The replacing upsert ended ${outcome.status}.`,
      );
      assert(
        await holds(target, operations, SECOND),
        "upsert did not replace the file.",
      );
    },
  },
  {
    name: "a write cancelled once it began to transfer stored nothing unless it says so",
    applies: (operations) => hasWrite(operations) && canInspect(operations),
    run: async (subject) => {
      assert(
        await cancelAfter(subject, 0),
        "The write reported no stage, progress or effect, so it never began to transfer and the cancel was never tried.",
      );

      let told = 1;

      while (await cancelAfter(subject, told)) {
        told += 1;
      }
    },
  },
  {
    name: "a write the provider refuses ends with no effect",
    applies: (operations, { faults }) =>
      hasWrite(operations) && faults?.refuse !== undefined,
    run: async ({ harness, file, write, operations }) => {
      harness.faults?.refuse?.();

      const outcome = await write(
        file("refused.txt"),
        FIRST,
        getMode(operations),
      ).result;

      assert(
        outcome.status === "failed",
        `A refused write ended ${outcome.status}.`,
      );
      assert(
        outcome.effect === "none",
        `A refused write ended with effect ${outcome.effect}, though the provider said it kept nothing.`,
      );
    },
  },
  {
    name: "a write whose answer was lost ends unknown, never none",
    applies: (operations, { faults }) =>
      hasWrite(operations) && faults?.loseAnswer !== undefined,
    run: async ({ harness, file, write, operations }) => {
      harness.faults?.loseAnswer?.();

      const outcome = await write(file("lost.txt"), FIRST, getMode(operations))
        .result;

      assert(
        outcome.status === "failed",
        `A write whose answer was lost ended ${outcome.status}.`,
      );
      assert(
        outcome.effect === "unknown",
        `A write whose answer was lost ended with effect ${outcome.effect}: the file may be stored.`,
      );
    },
  },
  {
    name: "a missing file stats as missing",
    applies: (operations) => operations.stat !== undefined,
    run: async ({ file }) => {
      const answer = await file("absent.txt").stat();

      assert(
        answer.status === "missing",
        `stat of a missing file answered ${answer.status}.`,
      );
    },
  },
  {
    name: "a missing file reads as missing",
    applies: (operations) => operations.read !== undefined,
    run: async ({ file }) => {
      const answer = await file("absent.txt").bytes({
        size: { maximum: 1_024 },
      });

      assert(
        answer.status === "missing",
        `bytes of a missing file answered ${answer.status}.`,
      );
    },
  },
  {
    name: "a read beyond its maximum fails with SIZE_LIMIT",
    applies: (operations) =>
      hasWrite(operations) && operations.read !== undefined,
    run: async ({ file, write, operations }) => {
      const target = file("large.txt");

      await write(target, FIRST, getMode(operations)).result;

      const answer = await target.bytes({ size: { maximum: 4 } });

      assert(
        answer.status === "failed" && answer.error.code === "SIZE_LIMIT",
        `A read over its maximum answered ${answer.status} instead of failing with SIZE_LIMIT.`,
      );
    },
  },
  {
    name: "remove removes a written file",
    applies: (operations) =>
      hasWrite(operations) &&
      operations.remove !== undefined &&
      operations.stat !== undefined,
    run: async ({ file, write, operations }) => {
      const target = file("removed.txt");

      await write(target, FIRST, getMode(operations)).result;

      const removed = await target.remove();
      const answer = await target.stat();

      assert(
        removed.status === "removed",
        `remove answered ${removed.status}.`,
      );
      assert(
        answer.status === "missing",
        "A removed file still stats as found.",
      );
    },
  },
  {
    name: "removing a missing file answers missing",
    applies: (operations) => operations.remove !== undefined,
    run: async ({ file }) => {
      const answer = await file("absent.txt").remove();

      assert(
        answer.status === "missing",
        `Removing a missing file answered ${answer.status}.`,
      );
    },
  },
  {
    name: "access grants a URI for a written file",
    applies: (operations) =>
      hasWrite(operations) && operations.access !== undefined,
    run: async ({ file, write, operations }) => {
      const target = file("access.txt");

      await write(target, FIRST, getMode(operations)).result;

      const answer = await target.access();

      assert(
        answer.status === "granted" && answer.uri !== "",
        `access answered ${answer.status}.`,
      );
      answer.release();
    },
  },
  {
    name: "access to a missing file answers missing",
    applies: (operations) => operations.access !== undefined,
    run: async ({ file }) => {
      const answer = await file("absent.txt").access();

      assert(
        answer.status === "missing",
        `access to a missing file answered ${answer.status}.`,
      );
    },
  },
];

/**
 * Runs the adapter contract against one adapter through a real Porter
 * runtime, with no test runner: each check that applies to the operations the
 * adapter provides runs on a fresh instance, and the first failure throws.
 *
 * @example
 * ```ts
 * test("memory passes the adapter conformance suite", async () => {
 *   const { passed } = await testStorageAdapter(harness);
 *
 *   expect(passed.length).toBeGreaterThan(0);
 * });
 * ```
 */
export const testStorageAdapter = async (
  harness: StorageAdapterHarness,
): Promise<ConformanceReport> => {
  const passed: string[] = [];
  const skipped: string[] = [];

  for (const check of CHECKS) {
    const adapter = harness.create();
    const { operations } = adapter;

    if (!check.applies(operations, harness)) {
      skipped.push(check.name);

      continue;
    }

    const runtime = new Runtime({
      clock: createSystemClock(),
      concurrency: 1,
      capacity: 16,
      history: 16,
      retry: Object.freeze({
        attempts: 1,
        delay: Object.freeze({ base: 0, maximum: 0 }),
      }),
      storages: freezeList([]),
    });

    const storage = Object.freeze({ name: harness.name });

    try {
      await check.run({
        harness,
        runtime,
        operations,
        file: (key) => createFile({ runtime, storage, operations }, key),
        write: (file, bytes, mode) =>
          file.write(harness.source(bytes, HINTS), { mode }),
      });
    } catch (error) {
      throw new Error(`${harness.name} failed "${check.name}".`, {
        cause: error,
      });
    } finally {
      runtime.dispose();
    }

    passed.push(check.name);
  }

  return Object.freeze({
    passed: freezeList(passed),
    skipped: freezeList(skipped),
  });
};
