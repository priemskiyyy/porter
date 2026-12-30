import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import {
  COMMITTED,
  CREATE_UPSERT_CHECKS,
  FIRST,
  getFailed,
} from "porter-integration/specs/expectations";

/** Row-level security: whoever is signed in may do everything, but for two folders. */
const POLICIES = `
  drop policy if exists "read" on storage.objects;
  drop policy if exists "create" on storage.objects;
  drop policy if exists "replace" on storage.objects;
  drop policy if exists "remove" on storage.objects;
  create policy "read" on storage.objects
    for select to authenticated using (true);
  create policy "create" on storage.objects
    for insert to authenticated with check (name not like 'private/%');
  create policy "replace" on storage.objects
    for update to authenticated using (true);
  create policy "remove" on storage.objects
    for delete to authenticated using (name not like 'kept/%');
`;

test.beforeAll(() => {
  execFileSync("docker", [
    ...["compose", "-f", "integration/compose.yaml", "exec", "-T", "postgres"],
    ...["psql", "-U", "postgres", "-q", "-v", "ON_ERROR_STOP=1"],
    ...["-c", POLICIES],
  ]);
});

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("supabase passes the adapter conformance suite against Supabase Storage", async ({
  page,
}) => {
  expect(await page.evaluate(() => scenarios.supabase.conformance())).toEqual({
    passed: [
      ...CREATE_UPSERT_CHECKS,
      "remove removes a written file",
      "removing a missing file answers missing",
      "access grants a URI for a written file",
      "access to a missing file answers missing",
    ],
    failure: null,
  });
});

test("a create over an existing file fails ALREADY_EXISTS with effect none and keeps it", async ({
  page,
}) => {
  expect(await page.evaluate(() => scenarios.supabase.createTwice())).toEqual({
    first: COMMITTED,
    second: getFailed("ALREADY_EXISTS", "none"),
    stored: { status: "found", value: FIRST },
  });
});

test("custom metadata in any alphabet and the named content type come back, from bytes and from a Blob", async ({
  page,
}) => {
  const stored = {
    size: 4,
    contentType: "text/markdown",
    custom: { city: "東京", name: "Müller" },
  };

  expect(await page.evaluate(() => scenarios.supabase.metadata())).toEqual([
    stored,
    stored,
  ]);
});

test("a login that ended is never told that a file is missing", async ({
  page,
}) => {
  expect(
    await page.evaluate(() => scenarios.supabase.answers("valid")),
  ).toEqual({
    write: "succeeded",
    stat: "found",
    read: "found",
    access: "granted",
    remove: "removed",
  });
  // Supabase answers "Bucket not found" to its stat and its download.
  expect(
    await page.evaluate(() => scenarios.supabase.answers("ended")),
  ).toEqual({
    write: "UNAUTHORIZED",
    stat: "NOT_FOUND",
    read: "NOT_FOUND",
    access: "UNAUTHORIZED",
    remove: "UNAUTHORIZED",
  });
});

test("a file that no policy shows is missing, and a bucket nobody made is NOT_FOUND", async ({
  page,
}) => {
  expect(
    await page.evaluate(() => scenarios.supabase.answers("anonymous")),
  ).toEqual({
    write: "UNAUTHORIZED",
    stat: "missing",
    read: "missing",
    access: "missing",
    remove: "missing",
  });
  expect(
    await page.evaluate(() => scenarios.supabase.answers("no bucket")),
  ).toMatchObject({
    write: "NOT_FOUND",
    stat: "NOT_FOUND",
    read: "NOT_FOUND",
    remove: "NOT_FOUND",
  });
});

test("a policy that refuses a write or a remove is UNAUTHORIZED", async ({
  page,
}) => {
  expect(await page.evaluate(() => scenarios.supabase.policies())).toEqual({
    refused: getFailed("UNAUTHORIZED", "none"),
    kept: COMMITTED,
    removed: "UNAUTHORIZED",
  });
});

test("a bucket's own limits refuse a size and a type", async ({ page }) => {
  expect(await page.evaluate(() => scenarios.supabase.limits())).toEqual({
    size: getFailed("SIZE_LIMIT", "none"),
    type: getFailed("CONTENT_TYPE_REJECTED", "none"),
  });
});

test("every name Supabase takes opens from its signed URL, and it takes no other", async ({
  page,
}) => {
  const taken = ["a b.txt", "a?1.png", "a&b+c=d,e;f:g@h$i.txt", "a'b(c)!*.txt"];
  const refused = ["東京.txt", "ü.txt", "Report #3.pdf", "100%.txt", "[a].txt"];

  expect(
    await page.evaluate((names) => scenarios.supabase.names(names), taken),
  ).toEqual(taken.map((name) => ({ opened: name })));
  expect(
    await page.evaluate((names) => scenarios.supabase.names(names), refused),
  ).toEqual(refused.map(() => "UNSUPPORTED"));
});
