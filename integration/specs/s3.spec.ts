import { expect, test } from "@playwright/test";

import {
  COMMITTED,
  CONFIRMED,
  CREATE_UPSERT_CHECKS,
  FIRST,
  getFailed,
  getStrayProgress,
} from "porter-integration/specs/expectations";

/** The multipart scenario's size: 12 MiB in parts of 5, 5 and 2 MiB. */
const SIZE = 12_582_912;

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("s3 passes the adapter conformance suite against versitygw", async ({
  page,
}) => {
  expect(await page.evaluate(() => scenarios.s3.conformance())).toEqual({
    passed: CREATE_UPSERT_CHECKS,
    failure: null,
  });
});

test("a second create of a key fails ALREADY_EXISTS with effect none and keeps the first bytes", async ({
  page,
}) => {
  expect(await page.evaluate(() => scenarios.s3.createTwice())).toEqual({
    first: COMMITTED,
    second: getFailed("ALREADY_EXISTS", "none"),
    stored: FIRST,
  });
});

test("an upsert replaces the object", async ({ page }) => {
  expect(await page.evaluate(() => scenarios.s3.upsertTwice())).toEqual({
    first: COMMITTED,
    second: COMMITTED,
    stored: "second",
  });
});

test("a 12 MiB multipart upload in 5 MiB parts stores exactly its bytes, with progress within its total", async ({
  page,
}) => {
  const result = await page.evaluate(() => scenarios.s3.multipart());

  // The backend completes the upload itself, so completing is its confirmation.
  expect(result.outcome).toEqual(CONFIRMED);
  expect(getStrayProgress(result.progress, SIZE)).toEqual([]);
  expect(result.progress.at(-1)).toEqual({ transferred: SIZE, total: SIZE });
  expect(result.sent.size).toBe(SIZE);
  // A multipart ETag ends with its part count.
  expect(result.stored).toEqual({
    size: SIZE,
    sha256: result.sent.sha256,
    etag: expect.stringMatching(/^"[0-9a-f]{32}-3"$/),
  });
});

test("a multipart create over an existing key fails ALREADY_EXISTS and keeps the object", async ({
  page,
}) => {
  // Completing may have been refused by the backend's own earlier attempt, so the effect stays unknown.
  expect(
    await page.evaluate(() => scenarios.s3.multipartOverExisting()),
  ).toEqual({
    first: COMMITTED,
    second: getFailed("ALREADY_EXISTS", "unknown"),
    stored: FIRST,
  });
});

test("an upload the backend confirms completes as application with the backend's metadata", async ({
  page,
}) => {
  expect(await page.evaluate(() => scenarios.s3.confirmed())).toEqual({
    outcome: CONFIRMED,
    metadata: {
      size: FIRST.length,
      contentType: "text/plain",
      modified: { at: expect.any(Number) },
      custom: {},
    },
    stored: FIRST,
  });
});
