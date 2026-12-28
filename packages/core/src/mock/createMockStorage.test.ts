import { createMockStorage } from "src/mock/createMockStorage";
import { createTestClock } from "src/mock/createTestClock";
import { testStorageAdapter } from "src/testing/testStorageAdapter";
import type { WriteRequest } from "src/types/WriteRequest";
import { Porter } from "src/utils/Porter";
import { flush, note } from "src/utils/porter.fixture";
import { PorterError } from "src/utils/PorterError";
import { source } from "src/utils/source";
import { expect, test } from "vitest";

test("the mock storage passes the adapter conformance suite", async () => {
  let latest = createMockStorage();

  const { skipped } = await testStorageAdapter({
    name: "mock",
    create: () => {
      latest = createMockStorage();

      return latest.storage;
    },
    source: (bytes, hints) => source.bytes(bytes, hints),
    calls: () => latest.control.calls().length,
    faults: {
      refuse: () => {
        latest.control.script({ outcome: "fail", code: "UNAUTHORIZED" });
      },
      loseAnswer: () => {
        latest.control.script({
          outcome: "fail",
          code: "NETWORK",
          effect: "unknown",
        });
      },
    },
  });

  expect(skipped).toEqual([]);
});

test("a suite run against an adapter whose refusal leaves the effect unknown names the check it failed", async () => {
  let latest = createMockStorage();

  const run = testStorageAdapter({
    name: "careless",
    create: () => {
      latest = createMockStorage();

      return latest.storage;
    },
    source: (bytes, hints) => source.bytes(bytes, hints),
    calls: () => latest.control.calls().length,
    faults: {
      refuse: () => {
        latest.control.script({
          outcome: "fail",
          code: "UNAUTHORIZED",
          effect: "unknown",
        });
      },
    },
  });

  await expect(run).rejects.toThrow(
    'careless failed "a write the provider refuses ends with no effect".',
  );
});

test("a suite run against an adapter that writes despite an abort names the check it failed", async () => {
  const careless = createMockStorage();

  const run = testStorageAdapter({
    name: "careless",
    create: () => {
      const { storage } = createMockStorage();
      const write = storage.operations.write;

      return {
        ...storage,
        operations: {
          ...storage.operations,
          write: {
            ...write,
            createSession: (request: WriteRequest<"bytes" | "blob">) => {
              const session = write.createSession(request);

              return {
                run: (context) =>
                  session.run({
                    ...context,
                    signal: new AbortController().signal,
                  }),
              };
            },
          },
        },
      };
    },
    source: (bytes, hints) => source.bytes(bytes, hints),
    calls: () => careless.control.calls().length,
  });

  await expect(run).rejects.toThrow(
    'careless failed "a write cancelled once it began to transfer stored nothing unless it says so".',
  );
});

test("a suite run against an adapter that looks at the signal too early names the check it failed", async () => {
  const early = createMockStorage();

  const run = testStorageAdapter({
    name: "early",
    create: () => {
      const { storage } = createMockStorage();
      const write = storage.operations.write;

      return {
        ...storage,
        operations: {
          ...storage.operations,
          write: {
            ...write,
            createSession: (request: WriteRequest<"bytes" | "blob">) => {
              const session = write.createSession(request);

              return {
                run: async (context) => {
                  context.stage("transferring");

                  if (context.signal.aborted) {
                    throw new PorterError({ code: "CANCELLED" });
                  }

                  context.stage("finalizing");

                  return session.run({
                    ...context,
                    signal: new AbortController().signal,
                  });
                },
              };
            },
          },
        },
      };
    },
    source: (bytes, hints) => source.bytes(bytes, hints),
    calls: () => early.control.calls().length,
  });

  await expect(run).rejects.toThrow(
    'early failed "a write cancelled once it began to transfer stored nothing unless it says so".',
  );
});

test("a suite run against an adapter that reports no stage, progress or effect fails the cancel check instead of skipping it", async () => {
  const silent = createMockStorage();

  const run = testStorageAdapter({
    name: "silent",
    create: () => {
      const { storage } = createMockStorage();
      const write = storage.operations.write;

      return {
        ...storage,
        operations: {
          ...storage.operations,
          write: {
            ...write,
            createSession: (request: WriteRequest<"bytes" | "blob">) => {
              const session = write.createSession(request);

              return {
                run: (context) =>
                  session.run({
                    ...context,
                    stage: () => {},
                    progress: () => {},
                    effect: () => {},
                  }),
              };
            },
          },
        },
      };
    },
    source: (bytes, hints) => source.bytes(bytes, hints),
    calls: () => silent.control.calls().length,
  });

  await expect(run).rejects.toThrow(
    'silent failed "a write cancelled once it began to transfer stored nothing unless it says so".',
  );
});

test("releasing an attempt that a cancel already ended leaves the other held attempts alone", async () => {
  const { storage, control } = createMockStorage();

  const porter = new Porter({
    storages: { mock: storage },
    clock: createTestClock(),
  });

  control.script({ outcome: "hold" }, { outcome: "hold" });

  const files = porter.storage("mock");
  const first = files.file("a.txt").write(note(), { mode: "create" });
  const second = files.file("b.txt").write(note(), { mode: "create" });

  await flush();

  const [ended, kept] = control.held();

  first.cancel();
  await flush();
  ended?.release();

  expect(control.held()).toEqual([kept]);

  second.cancel();
});
