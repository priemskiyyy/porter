import { source } from "@priemskiyyy/porter";
import { testStorageAdapter } from "@priemskiyyy/porter/testing";
import { expect, test } from "vitest";

import { blobUtilFileSystem } from "src/blobUtilFileSystem";
import { createFakeBlobUtil } from "src/fakeBlobUtil.fixture";

test("react-native-blob-util passes the adapter conformance suite", async () => {
  let latest = createFakeBlobUtil();

  const { skipped } = await testStorageAdapter({
    name: "react-native-blob-util",
    create: () => {
      latest = createFakeBlobUtil();

      return blobUtilFileSystem({ sdk: latest.sdk });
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
});
