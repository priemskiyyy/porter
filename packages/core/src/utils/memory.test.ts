import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import type { WriteSession } from "src/types/WriteSession";
import { Porter } from "src/utils/Porter";
import { PorterError } from "src/utils/PorterError";
import { flush, METADATA, note } from "src/utils/porter.fixture";
import { expect, test } from "vitest";
import { createTestClock } from "src/mock/createTestClock";

setFlagsFromString("--expose-gc");

const collectGarbage: () => void = runInNewContext("gc");

// Writes a note whose session holds its source the way an adapter's closures do, and answers whether the source is still alive.
const write = async (
  run: WriteSession["run"],
  end: (cancel: () => void) => void = () => {},
) => {
  const porter = new Porter({
    storages: {
      custom: {
        name: "custom",
        native: null,
        operations: {
          write: {
            sources: ["bytes"],
            modes: ["create"],
            createSession: (request) => ({
              run: async (context) => {
                const commit = await run(context);
                const { confirm } = commit;

                if (confirm === undefined) {
                  return { metadata: commit.metadata };
                }

                return {
                  metadata: commit.metadata,
                  confirm: async (operation) => ({
                    ...(await confirm(operation)),
                    size: request.source.size,
                  }),
                };
              },
            }),
          },
        },
      },
    },
    clock: createTestClock(),
  });

  let input: ReturnType<typeof note> | null = note();
  const held = new WeakRef(input);

  const transfer = porter
    .storage("custom")
    .file("note.txt")
    .write(input, { mode: "create" });

  input = null;
  await flush();
  end(transfer.cancel);

  const { status } = await transfer.result;

  await flush();
  collectGarbage();

  // The history still lists it, so nothing but the source is gone.
  expect(porter.transfers.get()).toEqual([transfer]);

  return { status, isHeld: held.deref() !== undefined };
};

test("an ended transfer drops its source", async () => {
  expect(await write(async () => ({ metadata: METADATA }))).toEqual({
    status: "succeeded",
    isHeld: false,
  });
});

test("an ended transfer drops its source also when your backend confirmed it", async () => {
  expect(
    await write(async () => ({
      metadata: METADATA,
      confirm: async () => METADATA,
    })),
  ).toEqual({ status: "succeeded", isHeld: false });
});

test("a transfer that was cancelled while its confirmation waited for a retry drops its source", async () => {
  expect(
    await write(
      async () => ({
        metadata: METADATA,
        confirm: async () => {
          throw new PorterError({ code: "NETWORK" });
        },
      }),
      (cancel) => cancel(),
    ),
  ).toEqual({ status: "cancelled", isHeld: false });
});
