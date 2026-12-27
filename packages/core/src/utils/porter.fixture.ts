import { createMockStorage } from "src/mock/createMockStorage";
import { createTestClock } from "src/mock/createTestClock";
import type { TestClockOptions } from "src/mock/types/TestClockOptions";
import type { AdapterCommit } from "src/types/AdapterCommit";
import type { AttemptContext } from "src/types/AttemptContext";
import type { PorterOptions } from "src/types/PorterOptions";
import type { WriteOperation } from "src/types/WriteOperation";
import type { WriteSession } from "src/types/WriteSession";
import { Porter } from "src/utils/Porter";
import { source } from "src/utils/source";
import { vi } from "vitest";

// Lets every queued microtask and promise continuation run.
export const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

// Catches what Porter rethrows in a microtask, which would otherwise reach the host's error reporting and fail the run.
export const catchReported = () => {
  const messages: string[] = [];
  const queueMicrotask = globalThis.queueMicrotask;

  vi.spyOn(globalThis, "queueMicrotask").mockImplementation((callback) =>
    queueMicrotask(() => {
      try {
        callback();
      } catch (error) {
        messages.push(error instanceof Error ? error.message : "not an error");
      }
    }),
  );

  return messages;
};

export const bytes = (text: string) => new TextEncoder().encode(text);

export const note = (text = "Hello, Porter") =>
  source.bytes(bytes(text), { name: "note.txt", contentType: "text/plain" });

type FixtureOptions = Omit<
  PorterOptions<{ files: ReturnType<typeof createMockStorage>["storage"] }>,
  "storages" | "clock"
> & { clock?: TestClockOptions };

export const createPorter = ({
  clock: clockOptions,
  ...options
}: FixtureOptions = {}) => {
  const clock = createTestClock(clockOptions);
  const { storage, control } = createMockStorage();

  const porter = new Porter({
    ...options,
    storages: { files: storage },
    clock,
  });

  return { porter, control, clock, files: porter.storage("files") };
};

// A storage whose every attempt runs `run`, for behavior the mock cannot script.
export const createSessionPorter = (
  run: (context: AttemptContext) => Promise<AdapterCommit>,
  {
    throwOnCreate = false,
    dispose,
  }: { throwOnCreate?: boolean; dispose?: WriteSession["dispose"] } = {},
) => {
  let created = 0;

  const write: WriteOperation<"bytes" | "uri", "create" | "upsert"> = {
    sources: ["bytes", "uri"],
    modes: ["create", "upsert"],
    createSession: () => {
      created += 1;

      if (throwOnCreate) {
        throw new Error("The session could not be created.");
      }

      return { run, dispose };
    },
  };

  const clock = createTestClock();

  const porter = new Porter({
    storages: {
      custom: { name: "custom", native: null, operations: { write } },
    },
    clock,
  });

  return {
    porter,
    clock,
    custom: porter.storage("custom"),
    created: () => created,
  };
};

export const METADATA = Object.freeze({
  size: 13,
  contentType: "text/plain",
  modified: null,
  custom: Object.freeze({}),
});
