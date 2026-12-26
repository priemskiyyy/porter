import { expect, test } from "@playwright/test";

import {
  COMMITTED,
  UPSERT_CHECKS,
  getStrayProgress,
} from "porter-integration/specs/expectations";

/** The chunked scenario's size: four 256 KiB PATCHes and a smaller last one. */
const SIZE = 1_060_000;

const PATCHES = 5;

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("tus passes the adapter conformance suite against tusd with tus-js-client's browser build", async ({
  page,
}) => {
  expect(await page.evaluate(() => scenarios.tus.conformance())).toEqual({
    passed: UPSERT_CHECKS,
    failure: null,
  });
});

test("a chunked upload of about 1 MiB succeeds and tusd holds exactly its bytes", async ({
  page,
}) => {
  const result = await page.evaluate(() => scenarios.tus.chunked());

  expect(result.outcome).toEqual(COMMITTED);
  expect(result.patches).toBe(PATCHES);
  expect(getStrayProgress(result.progress, SIZE)).toEqual([]);
  expect(result.progress.at(-1)).toEqual({ transferred: SIZE, total: SIZE });
  expect(result.stored).toBe(result.sent);
  expect(result.sent).toMatch(/^[0-9a-f]{64}$/);
});
