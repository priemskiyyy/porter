import { Porter, PorterError, source } from "@priemskiyyy/porter";
import type { HttpResponse, PorterErrorCode } from "@priemskiyyy/porter";
import { createTestClock } from "@priemskiyyy/porter/mock";
import { expect, test } from "vitest";

import { createFakeTransport } from "src/fakeTransport.fixture";
import { http } from "src/http";
import type { HttpUploadIntent } from "src/types/HttpUploadIntent";
import type { HttpUploadPlan } from "src/types/HttpUploadPlan";

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const PLAN: HttpUploadPlan = {
  request: {
    kind: "raw",
    method: "PUT",
    url: "https://uploads.example/cat.jpg?signature=1",
    headers: {},
  },
};

const photo = () =>
  source.bytes(new TextEncoder().encode("jpeg bytes"), {
    name: "cat.jpg",
    contentType: "image/jpeg",
  });

const answer = (
  status: number,
  headers: Record<string, string> = {},
): HttpResponse => ({ status, headers, body: "" });

const createPorter = ({
  handler,
  ...options
}: {
  handler?: Parameters<typeof createFakeTransport>[0];
} & Partial<
  Parameters<typeof http<"bytes" | "blob", "create" | "upsert">>[0]
> = {}) => {
  const { transport, sent } = createFakeTransport(handler);
  const intents: HttpUploadIntent[] = [];
  const clock = createTestClock();

  const uploads = http({
    transport,
    modes: ["create", "upsert"],
    prepare: async (intent) => {
      intents.push(intent);

      return PLAN;
    },
    ...options,
  });

  const porter = new Porter({ storages: { uploads }, clock });

  return { photos: porter.storage("uploads"), sent, intents, clock };
};

test("the backend is asked to sign for the key, mode and what the application said about the file", async () => {
  const { photos, intents, sent } = createPorter();

  await photos.file("cat.jpg").write(photo(), {
    mode: "create",
    metadata: { custom: { album: "summer" } },
  }).result;

  expect(intents).toEqual([
    {
      key: "cat.jpg",
      mode: "create",
      size: 10,
      contentType: "image/jpeg",
      custom: { album: "summer" },
    },
  ]);
  expect(sent).toEqual([{ request: PLAN.request, contentType: "image/jpeg" }]);
});

test("without a completion step, the provider's acceptance completes the write", async () => {
  const { photos } = createPorter();

  expect(
    await photos.file("cat.jpg").write(photo(), { mode: "create" }).result,
  ).toMatchObject({
    status: "succeeded",
    effect: "committed",
    result: {
      completion: "provider",
      metadata: {
        size: 10,
        contentType: "image/jpeg",
        modified: null,
        custom: {},
      },
    },
  });
});

test("with a completion step, the backend's confirmation completes the write with its metadata", async () => {
  const receipts: string[] = [];

  const { photos } = createPorter({
    handler: () => answer(200, { etag: '"v1"' }),
    complete: async ({ intent, response }) => {
      receipts.push(`${intent.key}:${response.headers["etag"]}`);

      return {
        size: 10,
        contentType: "image/jpeg",
        modified: { at: 42 },
        custom: { id: "file_1" },
      };
    },
  });

  const transfer = photos.file("cat.jpg").write(photo(), { mode: "create" });
  const stages: string[] = [];

  transfer.state.subscribe(() => {
    const state = transfer.state.get();

    if (state.status === "running" && !stages.includes(state.stage)) {
      stages.push(state.stage);
    }
  });

  expect(await transfer.result).toMatchObject({
    status: "succeeded",
    result: {
      completion: "application",
      metadata: { custom: { id: "file_1" } },
    },
  });
  expect(receipts).toEqual(['cat.jpg:"v1"']);
  expect(stages).toEqual(["preparing", "transferring", "finalizing"]);
});

const REFUSALS: Array<[number, PorterErrorCode]> = [
  [409, "ALREADY_EXISTS"],
  [412, "ALREADY_EXISTS"],
  [403, "UNAUTHORIZED"],
  [413, "SIZE_LIMIT"],
  [415, "CONTENT_TYPE_REJECTED"],
  [400, "PROVIDER"],
  [507, "QUOTA_EXCEEDED"],
];

test("a refusal keeps nothing: the effect goes back to none", async () => {
  for (const [status, code] of REFUSALS) {
    const { photos } = createPorter({
      handler: () => answer(status),
    });

    expect(
      await photos.file("cat.jpg").write(photo(), { mode: "create" }).result,
    ).toMatchObject({
      status: "failed",
      effect: "none",
      error: { code },
    });
  }
});

test("a 408 is retried, since the server stopped waiting and kept nothing", async () => {
  const { photos } = createPorter({ handler: () => answer(408) });
  const transfer = photos.file("cat.jpg").write(photo(), { mode: "create" });

  await flush();

  expect(transfer.state.get()).toMatchObject({
    status: "retrying",
    effect: "none",
    error: { code: "UNAVAILABLE" },
  });
  transfer.cancel();
});

test("a transport that fails before it sends, with any code but NETWORK or CANCELLED, leaves the effect none", async () => {
  for (const code of [
    "UNSUPPORTED",
    "SOURCE_UNREADABLE",
    "PROVIDER",
  ] satisfies PorterErrorCode[]) {
    const { photos } = createPorter({
      handler: () => {
        throw new PorterError({ code });
      },
    });

    expect(
      await photos.file("cat.jpg").write(photo(), { mode: "create" }).result,
    ).toMatchObject({
      status: "failed",
      effect: "none",
      error: { code },
    });
  }
});

test("an answer no rule accepts or refuses, such as a 202, may have stored the file", async () => {
  const { photos } = createPorter({ handler: () => answer(202) });

  expect(
    await photos.file("cat.jpg").write(photo(), { mode: "create" }).result,
  ).toMatchObject({
    status: "failed",
    effect: "unknown",
    error: { code: "PROVIDER" },
  });
});

test("a server error may have kept part of the file, so a create is not replayed", async () => {
  const { photos, sent } = createPorter({ handler: () => answer(503) });

  expect(
    await photos.file("cat.jpg").write(photo(), { mode: "create" }).result,
  ).toMatchObject({
    status: "failed",
    effect: "unknown",
    error: { code: "UNAVAILABLE" },
  });
  expect(sent).toHaveLength(1);
});

test("an upsert after a server error is signed and sent again", async () => {
  let calls = 0;

  const { photos, intents, sent, clock } = createPorter({
    handler: () => {
      calls += 1;

      return answer(calls === 1 ? 503 : 200);
    },
  });

  const transfer = photos.file("cat.jpg").write(photo(), { mode: "upsert" });

  await flush();
  clock.advance(250);

  expect(await transfer.result).toMatchObject({
    status: "succeeded",
    attempt: 2,
  });
  expect(intents).toHaveLength(2);
  expect(sent).toHaveLength(2);
});

test("Retry-After in seconds or as a date sets when the retry runs", async () => {
  for (const [header, delay] of [
    ["2", 2_000],
    [new Date(5_000).toUTCString(), 5_000],
  ] satisfies Array<[string, number]>) {
    let calls = 0;

    const { photos, clock } = createPorter({
      handler: () => {
        calls += 1;

        return answer(calls === 1 ? 429 : 200, { "retry-after": header });
      },
    });

    const transfer = photos.file("cat.jpg").write(photo(), { mode: "create" });

    await flush();

    expect(transfer.state.get()).toMatchObject({
      status: "retrying",
      effect: "none",
      next: { at: delay },
    });

    clock.advance(delay);

    expect(await transfer.result).toMatchObject({ status: "succeeded" });
  }
});

test("a Retry-After that is neither seconds nor an HTTP date is ignored, so the backoff runs", async () => {
  for (const header of [
    "0.5",
    "-5",
    "soon 5",
    "Thu Jan  1 00:00:05 2099",
    "Thu, 01 Jan 2099 00:00:05",
  ]) {
    const { photos } = createPorter({
      handler: () => answer(429, { "retry-after": header }),
    });

    const transfer = photos.file("cat.jpg").write(photo(), { mode: "create" });

    await flush();

    expect(transfer.state.get()).toMatchObject({
      status: "retrying",
      next: { at: 250 },
    });
    transfer.cancel();
  }
});

test("a plan's own accepted statuses replace the defaults", async () => {
  const { photos } = createPorter({
    handler: () => answer(308),
    prepare: async () => ({ ...PLAN, accepted: [308] }),
  });

  expect(
    (await photos.file("cat.jpg").write(photo(), { mode: "create" }).result)
      .status,
  ).toBe("succeeded");
});

test("a failed confirmation after the provider kept the file retries the confirmation only", async () => {
  let confirmations = 0;

  const { photos, sent, intents, clock } = createPorter({
    complete: async () => {
      confirmations += 1;

      if (confirmations === 1) {
        throw new PorterError({ code: "NETWORK" });
      }

      return {
        size: 10,
        contentType: "image/jpeg",
        modified: null,
        custom: {},
      };
    },
  });

  const transfer = photos.file("cat.jpg").write(photo(), { mode: "create" });

  await flush();

  expect(transfer.state.get()).toMatchObject({
    status: "retrying",
    effect: "committed",
  });

  clock.advance(250);

  expect(await transfer.result).toMatchObject({
    status: "succeeded",
    result: { completion: "application" },
  });
  expect(sent).toHaveLength(1);
  expect(intents).toHaveLength(1);
});

test("a backend that refuses to sign fails with what it said, before any byte leaves", async () => {
  const { photos, sent } = createPorter({
    prepare: async () => {
      throw new PorterError({ code: "QUOTA_EXCEEDED" });
    },
  });

  expect(
    await photos.file("cat.jpg").write(photo(), { mode: "create" }).result,
  ).toMatchObject({
    status: "failed",
    effect: "none",
    error: { code: "QUOTA_EXCEEDED" },
  });
  expect(sent).toEqual([]);
});

test("no answer after the bytes left leaves the effect unknown", async () => {
  const { photos } = createPorter({
    handler: () => "NETWORK",
  });

  expect(
    await photos.file("cat.jpg").write(photo(), { mode: "create" }).result,
  ).toMatchObject({
    status: "failed",
    effect: "unknown",
    error: { code: "NETWORK" },
  });
});

test("cancelling while the backend signs aborts its signal and sends nothing", async () => {
  const signals: AbortSignal[] = [];

  const { photos, sent } = createPorter({
    prepare: (_intent, { signal }) =>
      new Promise((_, reject) => {
        signals.push(signal);
        signal.addEventListener("abort", () =>
          reject(new PorterError({ code: "CANCELLED" })),
        );
      }),
  });

  const transfer = photos.file("cat.jpg").write(photo(), { mode: "create" });

  await flush();
  transfer.cancel();
  await flush();

  expect(signals[0]?.aborted).toBe(true);
  expect(sent).toEqual([]);
  expect(transfer.state.get()).toMatchObject({
    status: "cancelled",
    effect: "none",
  });
});
