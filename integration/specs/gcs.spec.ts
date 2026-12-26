import { expect, test } from "@playwright/test";

import {
  COMMITTED,
  CREATE_UPSERT_CHECKS,
  FIRST,
  getFailed,
  getStrayProgress,
} from "porter-integration/specs/expectations";

/** The chunked scenario's size: four 256 KiB chunks and a smaller last one. */
const SIZE = 1_060_000;

const CHUNK_SIZE = 262_144;

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("gcs passes the adapter conformance suite against fake-gcs-server", async ({
  page,
}) => {
  expect(await page.evaluate(() => scenarios.gcs.conformance())).toEqual({
    passed: CREATE_UPSERT_CHECKS,
    failure: null,
  });
});

test("a chunked upload of about 1 MiB in 256 KiB chunks stores exactly its bytes", async ({
  page,
}) => {
  test.skip(
    true,
    "fake-gcs-server 1.56.1 exposes only Location to CORS, so Chromium hides every 308's Range, and its status query completes an upload with the bytes it has so far: see integration/README.md.",
  );

  const result = await page.evaluate(() => scenarios.gcs.chunked());

  expect(result.outcome).toEqual(COMMITTED);
  expect(getStrayProgress(result.progress, SIZE)).toEqual([]);
  expect(result.progress.at(-1)).toEqual({ transferred: SIZE, total: SIZE });
  expect(result.stored).toBe(result.sent);
});

test("with a 308's Range hidden from the page, a chunked upload fails UNAVAILABLE after its first chunk and stores nothing", async ({
  page,
}) => {
  const result = await page.evaluate(() => scenarios.gcs.chunked(1));

  expect(result.outcome).toEqual(getFailed("UNAVAILABLE", "none"));
  expect(getStrayProgress(result.progress, SIZE)).toEqual([]);
  expect(result.progress.at(-1)).toEqual({
    transferred: CHUNK_SIZE,
    total: SIZE,
  });
  expect(result.stored).toBeNull();
});

test("a create over an existing object fails ALREADY_EXISTS with effect none at the last chunk and keeps it", async ({
  page,
}) => {
  // Both sessions opened: fake-gcs-server checks ifGenerationMatch=0 when the last byte arrives.
  expect(await page.evaluate(() => scenarios.gcs.createTwice())).toEqual({
    first: COMMITTED,
    second: getFailed("ALREADY_EXISTS", "none"),
    opened: 2,
    stored: FIRST,
  });
});
