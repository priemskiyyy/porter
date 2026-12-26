import { source } from "@priemskiyyy/porter";
import { testStorageAdapter } from "@priemskiyyy/porter/testing";
import { expect, test } from "vitest";

import { createFakeFirebaseStorageModule } from "src/fakeFirebaseStorageModule.fixture";
import { firebaseReactNative } from "src/firebaseReactNative";

test("React Native Firebase Storage passes the adapter conformance suite", async () => {
  let latest = createFakeFirebaseStorageModule();
  let count = 0;

  const { skipped } = await testStorageAdapter({
    name: "firebase-react-native",
    create: () => {
      latest = createFakeFirebaseStorageModule();

      return firebaseReactNative({ sdk: latest.sdk, storage: latest.storage });
    },
    // putFile is the adapter's own path, so every write starts from a device file.
    source: (bytes, hints) => {
      const uri = `file:///cache/conformance-${(count += 1)}.txt`;

      latest.seedFile(uri, bytes);

      return source.uri(uri, hints);
    },
    calls: () => latest.calls.length,
    faults: {
      refuse: () => {
        latest.fail("unauthorized");
      },
      loseAnswer: () => {
        latest.loseAnswer();
      },
    },
  });

  // No read, so the read-back, create, upsert-replaces and size-limit checks do not apply.
  expect(skipped).toEqual([
    "a written file reads back byte for byte",
    "create refuses an existing file with ALREADY_EXISTS and keeps it",
    "a missing file reads as missing",
    "a read beyond its maximum fails with SIZE_LIMIT",
  ]);
});
