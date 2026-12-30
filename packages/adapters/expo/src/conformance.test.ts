import { source } from "@priemskiyyy/porter";
import { testStorageAdapter } from "@priemskiyyy/porter/testing";
import { expoFileSystem } from "src/expoFileSystem";
import { createFakeExpoFileSystem } from "src/fakeExpoFileSystem.fixture";
import { expect, test } from "vitest";

test.each([57, 58])(
  "expo-file-system of SDK %i passes the adapter conformance suite",
  async (expo) => {
    let latest = createFakeExpoFileSystem({ expo });

    const { skipped } = await testStorageAdapter({
      name: "expo-file-system",
      create: () => {
        latest = createFakeExpoFileSystem({ expo });

        return expoFileSystem({ sdk: latest.sdk });
      },
      source: (bytes, hints) => source.bytes(bytes, hints),
      calls: () => latest.calls.length,
      faults: {
        // The disk is full, so staging the bytes fails before the destination is touched.
        refuse: () => {
          latest.fill();
        },
        // A local file system has no answer to lose.
      },
    });

    // Upsert only, so the create check does not apply.
    expect(skipped).toEqual([
      "create refuses an existing file with ALREADY_EXISTS and keeps it",
      "a write whose answer was lost ends unknown, never none",
    ]);
  },
);
