import { source } from "@priemskiyyy/porter";
import { testStorageAdapter } from "@priemskiyyy/porter/testing";
import { expect, test } from "vitest";

import { createFakeStorageManager } from "src/fakeStorageManager.fixture";
import { opfs } from "src/opfs";

test("opfs passes the adapter conformance suite", async () => {
  let latest = createFakeStorageManager();

  const { skipped } = await testStorageAdapter({
    name: "opfs",
    create: () => {
      latest = createFakeStorageManager();

      return opfs({ sdk: latest.sdk });
    },
    source: (bytes, hints) => source.bytes(bytes, hints),
    calls: () => latest.calls.length,
    faults: {
      // A browser that withholds storage: a full quota comes after getFileHandle left an empty file at the new key.
      refuse: () => {
        latest.refuse("SecurityError");
      },
      // A local file system has no answer to lose.
    },
  });

  // Upsert only, so the create check does not apply.
  expect(skipped).toEqual([
    "create refuses an existing file with ALREADY_EXISTS and keeps it",
    "a write whose answer was lost ends unknown, never none",
  ]);
});
