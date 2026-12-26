import { source } from "@priemskiyyy/porter";
import { testStorageAdapter } from "@priemskiyyy/porter/testing";
import { expect, test } from "vitest";

import { amplify } from "src/amplify";
import {
  createFakeAmplifyStorage,
  createStorageError,
} from "src/fakeAmplifyStorage.fixture";
import type { FakeUploadAnswer } from "src/fakeAmplifyStorage.fixture";

test("amplify passes the adapter conformance suite", async () => {
  let latest = createFakeAmplifyStorage();
  let answers: FakeUploadAnswer[] = [];

  const { skipped } = await testStorageAdapter({
    name: "amplify",
    create: () => {
      answers = [];
      latest = createFakeAmplifyStorage({ answers });

      return amplify({ sdk: latest.sdk });
    },
    source: (bytes, hints) => source.bytes(bytes, hints),
    calls: () => latest.invocations(),
    // The fake takes each upload task's answer as the task starts.
    faults: {
      refuse: () => {
        answers.push({ error: createStorageError("AccessDenied", 403) });
      },
      loseAnswer: () => {
        answers.push("lose");
      },
    },
  });

  // No remove, so the two remove checks do not apply.
  expect(skipped).toEqual([
    "remove removes a written file",
    "removing a missing file answers missing",
  ]);
});
