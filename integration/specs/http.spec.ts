import { expect, test } from "@playwright/test";

import {
  CONFIRMED,
  FIRST,
  getFailed,
} from "porter-integration/specs/expectations";

const LISTED = [
  {
    key: expect.stringMatching(/^[0-9a-f-]{36}\/note\.txt$/),
    size: FIRST.length,
    contentType: "text/plain",
  },
];

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("a signed PUT that the server confirms completes as application", async ({
  page,
}) => {
  expect(await page.evaluate(() => scenarios.http.confirmed())).toEqual({
    outcome: CONFIRMED,
    metadata: {
      size: FIRST.length,
      contentType: "text/plain",
      modified: { at: expect.any(Number) },
      custom: {},
    },
    listed: LISTED,
  });
});

test("a create over an existing file fails ALREADY_EXISTS with effect none and keeps the first version", async ({
  page,
}) => {
  // Only the first upload reached a confirmation, and its ETag still names the stored version.
  expect(await page.evaluate(() => scenarios.http.createTwice())).toEqual({
    first: CONFIRMED,
    second: getFailed("ALREADY_EXISTS", "none"),
    etags: 1,
    reconfirmed: FIRST.length,
    listed: LISTED,
  });
});
