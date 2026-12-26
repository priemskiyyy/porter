import { source } from "@priemskiyyy/porter";
import { testStorageAdapter } from "@priemskiyyy/porter/testing";
import { expect, test } from "vitest";

import { createFakeFirebaseStorage } from "src/fakeFirebaseStorage.fixture";
import type { FakeUploadAnswer } from "src/fakeFirebaseStorage.fixture";
import { firebase } from "src/firebase";

test("firebase passes the adapter conformance suite", async () => {
  let latest = createFakeFirebaseStorage();
  let answers: FakeUploadAnswer[] = [];

  const { skipped } = await testStorageAdapter({
    name: "firebase-storage",
    create: () => {
      answers = [];
      latest = createFakeFirebaseStorage({ answers });

      return firebase({ sdk: latest.sdk, storage: latest.storage });
    },
    source: (bytes, hints) => source.bytes(bytes, hints),
    calls: () => latest.calls.length,
    // The fake takes each upload task's answer as the task starts.
    faults: {
      refuse: () => {
        answers.push({ code: "storage/unauthorized" });
      },
      loseAnswer: () => {
        answers.push("lose");
      },
    },
  });

  // Upsert only, so the create check does not apply.
  expect(skipped).toEqual([
    "create refuses an existing file with ALREADY_EXISTS and keeps it",
  ]);
});
