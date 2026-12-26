import { source } from "@priemskiyyy/porter";
import type { Transfer } from "@priemskiyyy/porter";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { getTransferFacts } from "example-shared/formatting/getTransferFacts";
import { createParcelRuntime } from "example-shared/runtime/createParcelRuntime";

const runtimes: Array<ReturnType<typeof createParcelRuntime>> = [];

// The lab's latency, the bucket's speed and the retry delays all run on
// the host's timers, so the tests move time instead of waiting for it.
beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  for (const runtime of runtimes.splice(0)) {
    runtime.porter.dispose();
  }

  vi.useRealTimers();
});

const create = () => {
  const runtime = createParcelRuntime();

  runtimes.push(runtime);

  return runtime;
};

const note = () =>
  source.bytes(new TextEncoder().encode("studio notes"), {
    name: "notes.txt",
    contentType: "text/plain",
  });

const settle = async ({ result }: Transfer) => {
  await vi.runAllTimersAsync();

  return result;
};

const upload = (
  runtime: ReturnType<typeof create>,
  mode: "create" | "upsert" = "create",
) =>
  settle(
    runtime.porter.storage("inbox").file("notes.txt").write(note(), { mode }),
  );

const getPaths = (runtime: ReturnType<typeof create>) =>
  runtime.network.entries
    .get()
    .map((entry) => `${entry.method} ${entry.path} ${entry.outcome}`)
    .reverse();

test("a healthy upload is signed, sent, confirmed and shared", async () => {
  const runtime = create();

  expect(await upload(runtime)).toMatchObject({
    status: "succeeded",
    effect: "committed",
    result: { completion: "application" },
  });
  expect(runtime.server.files.get().map((file) => file.name)).toEqual([
    "notes.txt",
  ]);
  expect(getPaths(runtime)).toEqual([
    "POST /uploads/sign 200",
    "PUT /notes.txt 200",
    "POST /uploads/confirm 200",
  ]);
});

test("a lost answer leaves the file in the bucket, unconfirmed, and says it may be there", async () => {
  const runtime = create();

  runtime.lab.arm("lose-answer");

  expect(await upload(runtime)).toMatchObject({
    status: "failed",
    effect: "unknown",
    error: { code: "NETWORK" },
  });
  expect(runtime.bucket.find("notes.txt")).not.toBeNull();
  expect(runtime.server.files.get()).toEqual([]);
});

test("a dropped connection is not replayed for a create, and is for an upsert", async () => {
  const created = create();

  created.lab.arm("drop");

  expect(await upload(created)).toMatchObject({
    status: "failed",
    effect: "unknown",
  });

  const upserted = create();

  upserted.lab.arm("drop");

  expect(await upload(upserted, "upsert")).toMatchObject({
    status: "succeeded",
    attempt: 2,
  });
});

test("a rate limit is waited out and retried, with nothing sent", async () => {
  const runtime = create();

  runtime.lab.arm("rate-limit");

  expect(await upload(runtime)).toMatchObject({
    status: "succeeded",
    attempt: 2,
  });
});

test("an expired signature keeps nothing, and a full bucket refuses the file", async () => {
  const expired = create();

  expired.lab.arm("expire-grant");

  expect(await upload(expired)).toMatchObject({
    status: "failed",
    effect: "none",
    error: { code: "UNAUTHORIZED" },
  });

  const full = create();

  full.lab.setQuota("full");

  expect(await upload(full)).toMatchObject({
    status: "failed",
    effect: "none",
    error: { code: "QUOTA_EXCEEDED" },
  });
});

test("a failed confirmation is retried without sending the file again", async () => {
  const runtime = create();

  runtime.lab.arm("fail-confirm");

  expect(await upload(runtime)).toMatchObject({
    status: "succeeded",
    attempt: 2,
  });
  expect(getPaths(runtime).filter((path) => path.startsWith("PUT"))).toEqual([
    "PUT /notes.txt 200",
  ]);
});

test("a create over a shared file is refused by the bucket itself", async () => {
  const runtime = create();

  await upload(runtime);

  expect(await upload(runtime)).toMatchObject({
    status: "failed",
    effect: "none",
    error: { code: "ALREADY_EXISTS" },
  });
});

test("the three facts stay apart: pending while queued, a maybe for a lost answer, a no for a refusal", async () => {
  const runtime = create();

  const queued = runtime.porter
    .storage("inbox")
    .file("notes.txt")
    .write(note(), { mode: "create" });

  expect(getTransferFacts(queued.state.get())).toEqual({
    sent: "pending",
    stored: "pending",
    confirmed: "pending",
  });
  expect(getTransferFacts(await settle(queued))).toEqual({
    sent: "yes",
    stored: "yes",
    confirmed: "yes",
  });

  const lost = create();

  lost.lab.arm("lose-answer");

  expect(getTransferFacts(await upload(lost))).toEqual({
    sent: "yes",
    stored: "maybe",
    confirmed: "no",
  });

  const refused = create();

  refused.lab.arm("expire-grant");

  expect(getTransferFacts(await upload(refused))).toEqual({
    sent: "yes",
    stored: "no",
    confirmed: "no",
  });
});
