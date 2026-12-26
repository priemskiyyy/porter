import { expect, test } from "@playwright/test";

import { TRANSPORT_CHECKS } from "porter-integration/specs/expectations";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("xhr passes the transport conformance suite in Chromium against a real server, for bytes and for Blobs", async ({
  page,
}) => {
  expect(await page.evaluate(() => scenarios.xhr.conformance())).toEqual({
    bytes: { passed: TRANSPORT_CHECKS, failure: null },
    blob: { passed: TRANSPORT_CHECKS, failure: null },
  });
});
