import { source } from "@priemskiyyy/porter";
import { testStorageAdapter } from "@priemskiyyy/porter/testing";
import { expect, test } from "vitest";

import {
  createApiError,
  createFakeSupabaseStorage,
} from "src/fakeSupabaseStorage.fixture";
import { supabase } from "src/supabase";

test("supabase passes the adapter conformance suite", async () => {
  let latest = createFakeSupabaseStorage();

  const { skipped } = await testStorageAdapter({
    name: "supabase",
    create: () => {
      latest = createFakeSupabaseStorage();

      return supabase({ sdk: latest.sdk, bucket: "photos" });
    },
    source: (bytes, hints) => source.bytes(bytes, hints),
    calls: () => latest.calls.length,
    faults: {
      // A row-level security policy refusing the insert.
      refuse: () => {
        latest.fail("upload", createApiError(400, "403"));
      },
      loseAnswer: () => {
        latest.loseAnswer();
      },
    },
  });

  // Every operation and both modes, so every check applies.
  expect(skipped).toEqual([]);
});
