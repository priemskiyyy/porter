import { source } from "@priemskiyyy/porter";
import { createTestClock } from "@priemskiyyy/porter/mock";
import { testStorageAdapter } from "@priemskiyyy/porter/testing";
import { expect, test } from "vitest";

import { memory } from "src/memory";

// Two files, as no check writes more than two keys.
const QUOTA = { files: 2 };

test("memory passes the adapter conformance suite", async () => {
  let latest = memory({ quota: QUOTA });

  const { skipped } = await testStorageAdapter({
    name: "memory",
    create: () => {
      latest = memory({ quota: QUOTA });

      return latest;
    },
    source: (bytes, hints) => source.bytes(bytes, hints),
    // A memory storage has no provider to call.
    calls: () => 0,
    faults: {
      // Takes the two files the quota allows, stored before the next write starts on a later turn.
      refuse: () => {
        for (const key of ["full-1.txt", "full-2.txt"]) {
          latest.operations.write
            .createSession({
              key,
              mode: "create",
              source: source.bytes(new Uint8Array(1)),
              metadata: { contentType: null, custom: {} },
            })
            .run({
              signal: new AbortController().signal,
              clock: createTestClock(),
              stage: () => {},
              progress: () => {},
              effect: () => {},
            });
        }
      },
      // A memory store changes in one synchronous step, so it has no answer to lose.
    },
  });

  expect(skipped).toEqual([
    "a write whose answer was lost ends unknown, never none",
  ]);
});
