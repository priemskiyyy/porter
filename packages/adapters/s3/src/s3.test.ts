import { Porter, PorterError, source } from "@priemskiyyy/porter";
import type {
  AttemptContext,
  HttpResponse,
  HttpTransport,
  PorterErrorCode,
  Source,
  SourceKind,
  Transfer,
  TransferStage,
  WriteMode,
} from "@priemskiyyy/porter";
import { createTestClock } from "@priemskiyyy/porter/mock";
import { createFakeTransport } from "src/fakeTransport.fixture";
import { s3 } from "src/s3";
import type { S3MultipartOptions } from "src/types/S3MultipartOptions";
import type { S3MultipartReceipt } from "src/types/S3MultipartReceipt";
import type { S3Options } from "src/types/S3Options";
import type { S3UploadIntent } from "src/types/S3UploadIntent";
import { expect, test } from "vitest";

const MIB = 1_048_576;

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const answer = (
  status: number,
  headers: Record<string, string> = {},
  body = "",
): HttpResponse => ({ status, headers, body });

const METADATA = {
  size: 12 * MIB,
  contentType: "video/mp4",
  modified: { at: 42 },
  custom: { id: "file_1" },
};

const getPartUrl = (partNumber: number) =>
  `https://bucket.example/cat.mp4?partNumber=${partNumber}&uploadId=upload-1`;

const photo = () =>
  source.bytes(new TextEncoder().encode("jpeg bytes"), {
    name: "cat.jpg",
    contentType: "image/jpeg",
  });

const video = (size: number) =>
  source.blob(new Blob([new Uint8Array(size)]), {
    name: "cat.mp4",
    contentType: "video/mp4",
  });

// Claims a size without holding it, for sizes a test should not allocate: the
// fake transport never reads the bytes.
const claimed = (size: number): Source<"blob"> => ({
  kind: "blob",
  blob: new Blob([]),
  size,
  hints: { name: "cat.mp4", contentType: "video/mp4" },
});

// A backend that signs every request and logs each call in order.
const createStorage = (
  transport: HttpTransport<SourceKind>,
  options: Partial<S3Options<SourceKind, WriteMode>> = {},
  multipart: Partial<S3MultipartOptions> = {},
) => {
  const calls: string[] = [];
  const intents: S3UploadIntent[] = [];
  const receipts: S3MultipartReceipt[] = [];

  const storage = s3({
    transport,
    modes: ["create", "upsert"],
    sign: async (intent) => {
      calls.push("sign");
      intents.push(intent);

      return {
        request: {
          kind: "raw",
          method: "PUT",
          url: `https://bucket.example/${intent.key}`,
          headers: {},
        },
      };
    },
    multipart: {
      threshold: 10 * MIB,
      partSize: 5 * MIB,
      create: async (intent) => {
        calls.push("create");
        intents.push(intent);

        return { uploadId: "upload-1" };
      },
      signPart: async ({ partNumber }) => {
        calls.push(`sign part ${partNumber}`);

        return {
          request: {
            kind: "raw",
            method: "PUT",
            url: getPartUrl(partNumber),
            headers: {},
          },
        };
      },
      complete: async (receipt) => {
        calls.push("complete");
        receipts.push(receipt);

        return METADATA;
      },
      abort: async ({ uploadId }) => {
        calls.push(`abort ${uploadId}`);
      },
      ...multipart,
    },
    ...options,
  });

  return { storage, calls, intents, receipts };
};

type Setup = {
  script?: Parameters<typeof createFakeTransport>[0];
  options?: Partial<S3Options<SourceKind, WriteMode>>;
  multipart?: Partial<S3MultipartOptions>;
  attempts?: number;
};

const createPorter = ({ script, options, multipart, attempts }: Setup = {}) => {
  const { transport, sent } = createFakeTransport(script);
  const backend = createStorage(transport, options, multipart);
  const clock = createTestClock();

  const porter = new Porter({
    storages: { uploads: backend.storage },
    clock,
    retry: { attempts },
  });

  return {
    ...backend,
    uploads: porter.storage("uploads"),
    porter,
    clock,
    sent,
  };
};

// Runs one attempt straight on a session, logging its stages and effects
// among the backend's calls.
const startSession = (
  { storage, calls }: ReturnType<typeof createStorage>,
  input: Source<SourceKind>,
  context: Partial<AttemptContext> = {},
) => {
  const progress: [number, number | null][] = [];

  const session = storage.operations.write.createSession({
    key: "cat.mp4",
    mode: "create",
    source: input,
    metadata: { contentType: "video/mp4", custom: {} },
  });

  const run = session.run({
    signal: new AbortController().signal,
    clock: createTestClock(),
    stage: (stage) => {
      calls.push(`stage ${stage}`);
    },
    progress: (transferred, total) => {
      progress.push([transferred, total]);
    },
    effect: (effect) => {
      calls.push(`effect ${effect}`);
    },
    ...context,
  });

  return { run, progress };
};

test("a small source is signed for its key, mode and what the application said, and sent whole", async () => {
  const { uploads, intents, sent, calls } = createPorter();

  await uploads.file("cat.jpg").write(photo(), {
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
  expect(sent).toEqual([
    {
      url: "https://bucket.example/cat.jpg",
      range: null,
      contentType: "image/jpeg",
    },
  ]);
  expect(calls).toEqual(["sign"]);
});

test("a single upload reports unknown before its bytes leave, and commits by resolving once S3 stored them", async () => {
  const { transport } = createFakeTransport();
  const backend = createStorage(transport);

  expect(await startSession(backend, photo()).run).toMatchObject({
    metadata: { size: 10, contentType: "video/mp4" },
  });
  expect(backend.calls).toEqual([
    "sign",
    "stage transferring",
    "effect unknown",
  ]);
});

test("without a completion step, S3's acceptance completes a single upload", async () => {
  const { uploads } = createPorter();

  expect(
    await uploads.file("cat.jpg").write(photo(), { mode: "create" }).result,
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

test("with a completion step, the backend confirms a single upload by S3's answer", async () => {
  const receipts: string[] = [];

  const { uploads } = createPorter({
    options: {
      complete: async ({ intent, response }) => {
        receipts.push(`${intent.key}:${response.headers["etag"]}`);

        return METADATA;
      },
    },
  });

  const transfer = uploads.file("cat.jpg").write(photo(), { mode: "create" });
  const stages: TransferStage[] = [];

  transfer.state.subscribe(() => {
    const state = transfer.state.get();

    if (state.status === "running" && !stages.includes(state.stage)) {
      stages.push(state.stage);
    }
  });

  expect(await transfer.result).toMatchObject({
    status: "succeeded",
    result: { completion: "application", metadata: METADATA },
  });
  expect(receipts).toEqual(['cat.jpg:"etag-1"']);
  expect(stages).toEqual(["preparing", "transferring", "finalizing"]);
});

const REFUSALS: [number, PorterErrorCode][] = [
  [401, "UNAUTHORIZED"],
  [403, "UNAUTHORIZED"],
  [404, "NOT_FOUND"],
  [408, "UNAVAILABLE"],
  [409, "UNAVAILABLE"],
  [412, "ALREADY_EXISTS"],
  [413, "SIZE_LIMIT"],
  [415, "CONTENT_TYPE_REJECTED"],
  [429, "RATE_LIMITED"],
  [400, "PROVIDER"],
];

test("a refused single upload stored nothing, and its message names only the status", async () => {
  for (const [status, code] of REFUSALS) {
    const { uploads } = createPorter({
      script: { 1: answer(status, {}, "<Error><Code>Secret</Code></Error>") },
      attempts: 1,
    });

    expect(
      await uploads.file("cat.jpg").write(photo(), { mode: "create" }).result,
    ).toMatchObject({
      status: "failed",
      effect: "none",
      error: { code, message: `S3 answered HTTP ${status}.` },
    });
  }
});

const errorBody = (code: string) =>
  `<?xml version="1.0" encoding="UTF-8"?><Error><Code>${code}</Code><Message>Secret</Message></Error>`;

test("a 400 is read by the S3 code in its body: a timeout is retried, a size is SIZE_LIMIT", async () => {
  for (const [code, expected] of [
    ["RequestTimeout", "UNAVAILABLE"],
    ["EntityTooLarge", "SIZE_LIMIT"],
    ["EntityTooSmall", "SIZE_LIMIT"],
    ["InvalidArgument", "PROVIDER"],
  ] satisfies [string, PorterErrorCode][]) {
    const { uploads, sent } = createPorter({
      script: { 1: answer(400, {}, errorBody(code)) },
      attempts: 1,
    });

    expect(
      await uploads.file("cat.jpg").write(photo(), { mode: "create" }).result,
    ).toMatchObject({
      status: "failed",
      effect: "none",
      error: { code: expected, message: "S3 answered HTTP 400." },
    });
    expect(sent).toHaveLength(1);
  }
});

test("a single upload S3 answered 400 RequestTimeout stored nothing, so even a create is sent again", async () => {
  const { uploads, sent, clock } = createPorter({
    script: { 1: answer(400, {}, errorBody("RequestTimeout")) },
  });

  const transfer = uploads.file("cat.jpg").write(photo(), { mode: "create" });

  await flush();

  expect(transfer.state.get()).toMatchObject({
    status: "retrying",
    effect: "none",
    error: { code: "UNAVAILABLE" },
  });

  clock.advance(250);

  expect(await transfer.result).toMatchObject({
    status: "succeeded",
    attempt: 2,
  });
  expect(sent).toHaveLength(2);
});

test("only a 400 is read by its body: the status decides for every other answer", async () => {
  for (const status of [403, 409, 500]) {
    const { uploads } = createPorter({
      script: { 1: answer(status, {}, errorBody("EntityTooLarge")) },
      attempts: 1,
    });

    const outcome = await uploads
      .file("cat.jpg")
      .write(photo(), { mode: "upsert" }).result;

    expect(outcome.status === "failed" && outcome.error.code).not.toBe(
      "SIZE_LIMIT",
    );
  }
});

test("a 501 NotImplemented is PROVIDER and stored nothing, so nothing is sent again", async () => {
  const { uploads, sent } = createPorter({
    script: { 1: answer(501, {}, errorBody("NotImplemented")) },
  });

  const transfer = uploads.file("cat.jpg").write(photo(), { mode: "create" });

  await flush();

  expect(transfer.state.get()).toMatchObject({
    status: "failed",
    attempt: 1,
    effect: "none",
    error: { code: "PROVIDER", message: "S3 answered HTTP 501." },
  });
  expect(sent).toHaveLength(1);
});

test("a transport that refuses before it sends leaves a single upload's effect none", async () => {
  const { uploads } = createPorter({ script: { 1: "UNSUPPORTED" } });

  expect(
    await uploads.file("cat.jpg").write(photo(), { mode: "create" }).result,
  ).toMatchObject({
    status: "failed",
    effect: "none",
    error: { code: "UNSUPPORTED" },
  });
});

test("an answer S3 never gives for a stored object or a refusal, such as a 202, may have stored it", async () => {
  const { uploads } = createPorter({ script: { 1: answer(202) } });

  expect(
    await uploads.file("cat.jpg").write(photo(), { mode: "create" }).result,
  ).toMatchObject({
    status: "failed",
    effect: "unknown",
    error: { code: "PROVIDER" },
  });
});

test("a server error to a single upload may have stored it, so a create is not sent again", async () => {
  for (const status of [500, 503]) {
    const { uploads, sent } = createPorter({ script: { 1: answer(status) } });

    expect(
      await uploads.file("cat.jpg").write(photo(), { mode: "create" }).result,
    ).toMatchObject({
      status: "failed",
      effect: "unknown",
      error: { code: "UNAVAILABLE", message: `S3 answered HTTP ${status}.` },
    });
    expect(sent).toHaveLength(1);
  }
});

test("an upsert after a server error to a single upload is sent again", async () => {
  const { uploads, sent, clock } = createPorter({ script: { 1: answer(500) } });
  const transfer = uploads.file("cat.jpg").write(photo(), { mode: "upsert" });

  await flush();

  expect(transfer.state.get()).toMatchObject({
    status: "retrying",
    effect: "unknown",
    error: { code: "UNAVAILABLE" },
  });

  clock.advance(250);

  expect(await transfer.result).toMatchObject({
    status: "succeeded",
    attempt: 2,
  });
  expect(sent).toHaveLength(2);
});

test("Retry-After in seconds or as a date sets when the retry runs", async () => {
  for (const [header, delay] of [
    ["2", 2_000],
    [new Date(5_000).toUTCString(), 5_000],
  ] satisfies [string, number][]) {
    const { uploads, clock } = createPorter({
      script: { 1: answer(429, { "retry-after": header }) },
    });

    const transfer = uploads.file("cat.jpg").write(photo(), { mode: "create" });

    await flush();

    expect(transfer.state.get()).toMatchObject({
      status: "retrying",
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
    const { uploads } = createPorter({
      script: { 1: answer(429, { "retry-after": header }) },
    });

    const transfer = uploads.file("cat.jpg").write(photo(), { mode: "create" });

    await flush();

    expect(transfer.state.get()).toMatchObject({
      status: "retrying",
      next: { at: 250 },
    });
    transfer.cancel();
  }
});

test("no answer after a single upload's bytes left leaves the effect unknown, so a create is not sent again", async () => {
  const { uploads, sent } = createPorter({ script: { 1: "NETWORK" } });

  expect(
    await uploads.file("cat.jpg").write(photo(), { mode: "create" }).result,
  ).toMatchObject({
    status: "failed",
    effect: "unknown",
    error: { code: "NETWORK" },
  });
  expect(sent).toHaveLength(1);
});

test("cancelling while the backend signs aborts its signal and sends nothing", async () => {
  const signals: AbortSignal[] = [];

  const { uploads, sent } = createPorter({
    options: {
      sign: (_intent, { signal }) =>
        new Promise((_, reject) => {
          signals.push(signal);
          signal.addEventListener("abort", () =>
            reject(new PorterError({ code: "CANCELLED" })),
          );
        }),
    },
  });

  const transfer = uploads.file("cat.jpg").write(photo(), { mode: "create" });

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

test("a large source goes up in exact ranges, complete lists every ETag in order, and it is never aborted", async () => {
  const { uploads, sent, calls, receipts } = createPorter();

  expect(
    await uploads.file("cat.mp4").write(video(12 * MIB), { mode: "create" })
      .result,
  ).toMatchObject({
    status: "succeeded",
    effect: "committed",
    result: { completion: "application", metadata: METADATA },
  });

  await flush();

  expect(sent).toEqual([
    {
      url: getPartUrl(1),
      range: { offset: 0, length: 5 * MIB },
      contentType: null,
    },
    {
      url: getPartUrl(2),
      range: { offset: 5 * MIB, length: 5 * MIB },
      contentType: null,
    },
    {
      url: getPartUrl(3),
      range: { offset: 10 * MIB, length: 2 * MIB },
      contentType: null,
    },
  ]);
  expect(receipts).toEqual([
    {
      intent: {
        key: "cat.mp4",
        mode: "create",
        size: 12 * MIB,
        contentType: "video/mp4",
        custom: {},
      },
      uploadId: "upload-1",
      parts: [
        { partNumber: 1, etag: '"etag-1"' },
        { partNumber: 2, etag: '"etag-2"' },
        { partNumber: 3, etag: '"etag-3"' },
      ],
    },
  ]);
  expect(calls).toEqual([
    "create",
    "sign part 1",
    "sign part 2",
    "sign part 3",
    "complete",
  ]);
});

test("only a source of known size at or above the threshold goes up in parts", async () => {
  for (const [input, first] of [
    [claimed(10 * MIB), "create"],
    [claimed(10 * MIB - 1), "sign"],
    [source.uri("file:///cat.mp4"), "sign"],
  ] satisfies [Source<SourceKind>, string][]) {
    const { transport } = createFakeTransport();
    const backend = createStorage(transport);

    await startSession(backend, input).run;

    expect(backend.calls[0]).toBe(first);
  }

  const { transport } = createFakeTransport();
  const single = createStorage(transport, { multipart: undefined });

  await startSession(single, claimed(1_024 * MIB)).run;

  expect(single.calls[0]).toBe("sign");
});

test("by default a source from 100 MiB goes up in 8 MiB parts", async () => {
  for (const [size, count] of [
    [100 * MIB, 13],
    [100 * MIB - 1, 1],
  ] satisfies [number, number][]) {
    const { transport, sent } = createFakeTransport();

    const backend = createStorage(
      transport,
      {},
      { threshold: undefined, partSize: undefined },
    );

    await startSession(backend, claimed(size)).run;

    expect(sent).toHaveLength(count);
  }

  const { transport, sent } = createFakeTransport();

  const backend = createStorage(
    transport,
    {},
    { threshold: undefined, partSize: undefined },
  );

  await startSession(backend, claimed(100 * MIB)).run;

  expect(sent.at(-1)?.range).toEqual({ offset: 96 * MIB, length: 4 * MIB });
});

test("a source that would need more than 10,000 parts gets larger ones", async () => {
  const size = 10_001 * 5 * MIB;
  const partSize = Math.ceil(size / 10_000);
  const { transport, sent } = createFakeTransport();
  const backend = createStorage(transport);

  await startSession(backend, claimed(size)).run;

  expect(sent).toHaveLength(10_000);
  expect(sent[0]?.range).toEqual({ offset: 0, length: partSize });
  expect(sent.at(-1)?.range).toEqual({
    offset: 9_999 * partSize,
    length: size - 9_999 * partSize,
  });
});

test("the effect stays none while parts upload, turns unknown for complete, and the upload commits once complete resolved", async () => {
  const { transport } = createFakeTransport();
  const backend = createStorage(transport);

  await startSession(backend, claimed(12 * MIB)).run;

  expect(backend.calls).toEqual([
    "create",
    "stage transferring",
    "sign part 1",
    "sign part 2",
    "sign part 3",
    "stage finalizing",
    "effect unknown",
    "complete",
  ]);
});

test("progress adds the acknowledged parts to the part in flight, against the source's size", async () => {
  const { transport } = createFakeTransport();
  const backend = createStorage(transport);
  const session = startSession(backend, claimed(12 * MIB));
  const total = 12 * MIB;

  await session.run;

  expect(session.progress).toEqual(
    [2.5, 5, 5, 7.5, 10, 10, 11, 12, 12].map((mebibytes) => [
      mebibytes * MIB,
      total,
    ]),
  );
});

test("a part that fails with NETWORK or a server error is sent again alone, in the same upload", async () => {
  for (const failure of [
    "NETWORK",
    answer(500),
    answer(400, {}, errorBody("RequestTimeout")),
  ] satisfies (HttpResponse | "NETWORK")[]) {
    const { uploads, sent, calls, receipts, clock } = createPorter({
      script: { 2: failure },
    });

    const transfer = uploads
      .file("cat.mp4")
      .write(video(12 * MIB), { mode: "create" });

    await flush();

    expect(transfer.state.get()).toMatchObject({
      status: "retrying",
      effect: "none",
    });

    clock.advance(250);

    expect(await transfer.result).toMatchObject({
      status: "succeeded",
      attempt: 2,
    });
    expect(calls).toEqual([
      "create",
      "sign part 1",
      "sign part 2",
      "sign part 2",
      "sign part 3",
      "complete",
    ]);
    expect(sent.map(({ range }) => range?.offset)).toEqual([
      0,
      5 * MIB,
      5 * MIB,
      10 * MIB,
    ]);
    expect(receipts[0]?.parts).toEqual([
      { partNumber: 1, etag: '"etag-1"' },
      { partNumber: 2, etag: '"etag-3"' },
      { partNumber: 3, etag: '"etag-4"' },
    ]);
  }
});

test("a part answered without an ETag fails with PROVIDER, naming the CORS rule to fix", async () => {
  const { uploads, calls } = createPorter({ script: { 1: answer(200) } });

  const outcome = await uploads
    .file("cat.mp4")
    .write(video(12 * MIB), { mode: "create" }).result;

  await flush();

  expect(outcome).toMatchObject({
    status: "failed",
    effect: "none",
    error: { code: "PROVIDER" },
  });
  expect(outcome.status === "failed" && outcome.error.message).toContain(
    "CORS rules must expose ETag",
  );
  expect(calls).toEqual(["create", "sign part 1", "abort upload-1"]);
});

test("a lost answer to complete leaves the effect unknown: a create fails, an upsert completes again", async () => {
  for (const mode of ["create", "upsert"] satisfies WriteMode[]) {
    const receipts: S3MultipartReceipt[] = [];

    const { uploads, sent, calls, clock } = createPorter({
      multipart: {
        complete: async (receipt) => {
          receipts.push(receipt);

          if (receipts.length === 1) {
            throw new PorterError({ code: "NETWORK" });
          }

          return METADATA;
        },
      },
    });

    const transfer = uploads.file("cat.mp4").write(video(12 * MIB), { mode });

    await flush();
    clock.advance(250);

    const outcome = await transfer.result;

    await flush();

    expect(sent).toHaveLength(3);

    if (mode === "create") {
      expect(outcome).toMatchObject({
        status: "failed",
        effect: "unknown",
        error: { code: "NETWORK" },
      });
      expect(receipts).toHaveLength(1);
      expect(calls.at(-1)).toBe("abort upload-1");

      continue;
    }

    expect(outcome).toMatchObject({ status: "succeeded", attempt: 2 });
    expect(receipts).toHaveLength(2);
    expect(receipts[1]).toEqual(receipts[0]);
    expect(calls.at(-1)).toBe("sign part 3");
  }
});

test("cancelling a multipart upload aborts it once its attempt settled", async () => {
  let transfer: Transfer | null = null;

  const { uploads, sent, calls } = createPorter({
    multipart: {
      signPart: async ({ partNumber }) => {
        calls.push(`sign part ${partNumber}`);

        if (partNumber === 2) {
          transfer?.cancel();
        }

        return {
          request: {
            kind: "raw",
            method: "PUT",
            url: getPartUrl(partNumber),
            headers: {},
          },
        };
      },
    },
  });

  transfer = uploads.file("cat.mp4").write(video(12 * MIB), { mode: "create" });

  expect(await transfer.result).toMatchObject({
    status: "cancelled",
    effect: "none",
  });

  await flush();

  expect(sent).toHaveLength(1);
  expect(calls).toEqual([
    "create",
    "sign part 1",
    "sign part 2",
    "abort upload-1",
  ]);
});

test.each<{ act: "cancel" | "dispose"; at: "stage" | "effect" }>([
  { act: "cancel", at: "stage" },
  { act: "dispose", at: "stage" },
  { act: "cancel", at: "effect" },
])(
  "a listener that calls $act at the $at of the end stops the upload before your backend completes it",
  async ({ act, at }) => {
    const { porter, uploads, calls } = createPorter();

    const transfer = uploads
      .file("cat.mp4")
      .write(video(12 * MIB), { mode: "create" });

    transfer.state.subscribe(() => {
      const state = transfer.state.get();

      if (
        state.status !== "running" ||
        state.stage !== "finalizing" ||
        state.effect !== (at === "stage" ? "none" : "unknown")
      ) {
        return;
      }

      if (act === "cancel") {
        transfer.cancel();
      } else {
        porter.dispose();
      }
    });

    expect(await transfer.result).toMatchObject({
      status: "cancelled",
      effect: at === "stage" ? "none" : "unknown",
    });

    await flush();

    expect(calls).toEqual([
      "create",
      "sign part 1",
      "sign part 2",
      "sign part 3",
      "abort upload-1",
    ]);
  },
);

test("a signal aborted while a part uploads stops before the next part is signed", async () => {
  const { transport, sent } = createFakeTransport();
  const backend = createStorage(transport);
  const controller = new AbortController();

  const { run } = startSession(backend, claimed(12 * MIB), {
    signal: controller.signal,
    progress: () => {
      controller.abort();
    },
  });

  await expect(run).rejects.toMatchObject({ code: "CANCELLED" });
  expect(sent).toHaveLength(1);
  expect(backend.calls).toEqual([
    "create",
    "stage transferring",
    "sign part 1",
  ]);
});

test("a failing abort is reported as a cleanup failure", async () => {
  const events: string[] = [];

  const { uploads, porter } = createPorter({
    script: { 1: answer(200) },
    multipart: {
      abort: async () => {
        throw new PorterError({ code: "NETWORK" });
      },
    },
  });

  porter.diagnostics.events.subscribe(({ type }) => {
    events.push(type);
  });

  await uploads.file("cat.mp4").write(video(12 * MIB), { mode: "create" })
    .result;
  await flush();

  expect(events).toContain("cleanup-failed");
});

const getThrown = (callback: () => void) => {
  try {
    callback();
  } catch (error) {
    return error;
  }

  return null;
};

test("a part size S3 would refuse throws INVALID_CONFIGURATION when the storage is created", () => {
  const { transport } = createFakeTransport();

  for (const partSize of [5 * MIB - 1, 5.5 * MIB + 0.5, 5 * 1_024 * MIB + 1]) {
    expect(
      getThrown(() => createStorage(transport, {}, { partSize })),
    ).toMatchObject({ code: "INVALID_CONFIGURATION" });
  }

  expect(
    getThrown(() => createStorage(transport, {}, { partSize: 5 * MIB })),
  ).toBeNull();
});
