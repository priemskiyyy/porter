import { source } from "@priemskiyyy/porter";
import { testStorageAdapter } from "@priemskiyyy/porter/testing";
import { expect, test } from "vitest";

import { createFakeTus } from "src/fakeTus.fixture";
import { tus } from "src/tus";

test("tus passes the adapter conformance suite", async () => {
  let latest = createFakeTus();

  const { passed } = await testStorageAdapter({
    name: "tus",
    create: () => {
      latest = createFakeTus();

      return tus({
        sdk: latest.sdk,
        endpoint: "https://tus.example/files/",
        modes: ["upsert"],
      });
    },
    source: (bytes, hints) => source.bytes(bytes, hints),
    calls: () => latest.calls.length,
    faults: {
      refuse: () => {
        latest.fail({ method: "POST", status: 403 });
      },
      // The server takes every byte of the only PATCH, completing the upload, and never answers.
      loseAnswer: () => {
        latest.fail({
          method: "PATCH",
          status: null,
          received: Number.POSITIVE_INFINITY,
        });
      },
    },
  });

  // Write only: every other check needs a read, a stat or a removal.
  expect(passed).toEqual([
    "constructing the adapter calls the provider nothing",
    "a write succeeds with a committed effect and progress within its total",
    "a write the provider refuses ends with no effect",
    "a write whose answer was lost ends unknown, never none",
  ]);
});
