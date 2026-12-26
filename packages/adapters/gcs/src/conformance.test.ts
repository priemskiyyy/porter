import { source } from "@priemskiyyy/porter";
import { testStorageAdapter } from "@priemskiyyy/porter/testing";
import { expect, test } from "vitest";

import { createFakeGcs } from "src/fakeGcs.fixture";
import type { FakeFault } from "src/fakeGcs.fixture";
import { gcs } from "src/gcs";

test("gcs passes the adapter conformance suite", async () => {
  let latest = createFakeGcs();
  let faults: Partial<Record<number, FakeFault>> = {};

  const { passed } = await testStorageAdapter({
    name: "gcs",
    create: () => {
      faults = {};
      latest = createFakeGcs(faults);

      return gcs({
        transport: latest.transport,
        modes: ["upsert"],
        open: latest.open,
      });
    },
    source: (bytes, hints) => source.bytes(bytes, hints),
    calls: () => latest.calls(),
    // The conformance file goes up in one chunk, the first request sent.
    faults: {
      refuse: () => {
        faults[1] = {
          kind: "answer",
          response: { status: 403, headers: {}, body: "" },
        };
      },
      loseAnswer: () => {
        faults[1] = { kind: "drop", bytes: Number.POSITIVE_INFINITY };
      },
    },
  });

  // Write only, so the stat, read, remove and access checks do not apply.
  expect(passed).toEqual([
    "constructing the adapter calls the provider nothing",
    "a write succeeds with a committed effect and progress within its total",
    "a write the provider refuses ends with no effect",
    "a write whose answer was lost ends unknown, never none",
  ]);
});
