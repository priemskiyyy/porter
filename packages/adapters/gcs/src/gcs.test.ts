import { Porter, PorterError, source } from "@priemskiyyy/porter";
import type {
  HttpResponse,
  HttpTransport,
  PorterErrorCode,
  Source,
  Transfer,
  TransferStage,
  WriteMode,
} from "@priemskiyyy/porter";
import { createTestClock } from "@priemskiyyy/porter/mock";
import type { TestClock } from "@priemskiyyy/porter/mock";
import type { FakeFault } from "src/fakeGcs.fixture";
import { createFakeGcs } from "src/fakeGcs.fixture";
import { gcs } from "src/gcs";
import type { GcsOptions } from "src/types/GcsOptions";
import type { GcsUploadReceipt } from "src/types/GcsUploadReceipt";
import { expect, test } from "vitest";

const KIB_256 = 262_144;

// Two full chunks and a half one at the smallest chunk size.
const SIZE = 655_360;

const METADATA = {
  size: SIZE,
  contentType: "video/mp4",
  modified: { at: 42 },
  custom: { id: "file_1" },
};

const getUrl = (upload: number) =>
  `https://storage.googleapis.com/upload/storage/v1/b/bucket/o?uploadType=resumable&upload_id=${upload}`;

const answer = (
  status: number,
  headers: Record<string, string> = {},
  body = "",
): HttpResponse => ({ status, headers, body });

const getBytes = (size: number) =>
  Uint8Array.from({ length: size }, (_, index) => index % 251);

const video = (size = SIZE) =>
  source.bytes(getBytes(size), { name: "intro.mp4", contentType: "video/mp4" });

/** Whether these are all the bytes of the video. `toEqual` looks at them one at a time, which takes seconds on a slow machine. */
const isVideo = (bytes: Uint8Array = new Uint8Array()) =>
  Buffer.compare(bytes, getBytes(SIZE)) === 0;

const chunk = (first: number, last: number, total = SIZE) => ({
  headers: { "Content-Range": `bytes ${first}-${last}/${total}` },
  range: { offset: first, length: last - first + 1 },
});

const query = (total = SIZE) => ({
  headers: { "Content-Range": `bytes */${total}` },
  range: { offset: 0, length: 0 },
});

type Setup = {
  faults?: Partial<Record<number, FakeFault>>;
  options?: Partial<GcsOptions<"bytes" | "uri", WriteMode>>;
  attempts?: number;
};

const createPorter = ({ faults, options, attempts }: Setup = {}) => {
  const fake = createFakeGcs(faults);
  const clock = createTestClock();

  const storage = gcs({
    transport: fake.transport,
    modes: ["create", "upsert"],
    open: fake.open,
    chunkSize: KIB_256,
    ...options,
  });

  const porter = new Porter({
    storages: { videos: storage },
    clock,
    retry: { attempts },
  });

  return { fake, clock, videos: porter.storage("videos") };
};

// Runs each retry as soon as it is scheduled, so a test awaits the transfer alone.
const settle = (transfer: Transfer, clock: TestClock) => {
  const stop = transfer.state.subscribe(() => {
    const state = transfer.state.get();

    if (state.status === "retrying") {
      queueMicrotask(() => {
        clock.advance(state.next.at - clock.now());
      });
    }
  });

  return transfer.result.finally(stop);
};

const getSent = (fake: ReturnType<typeof createFakeGcs>) =>
  fake.sent.map(({ headers, range }) => ({ headers, range }));

// Runs attempts straight on one session, logging its stages, effects and
// requests in order.
const createLoggedSession = (
  setup: Setup = {},
  input: Source<"bytes" | "uri"> = video(),
) => {
  const fake = createFakeGcs(setup.faults);
  const calls: string[] = [];
  const progress: [number, number | null][] = [];

  const transport: HttpTransport<"bytes" | "uri"> = {
    sources: fake.transport.sources,
    send: (request, context) => {
      calls.push(`PUT ${request.headers["Content-Range"] ?? "whole"}`);

      return fake.transport.send(request, context);
    },
  };

  const storage = gcs({
    transport,
    modes: ["create", "upsert"],
    open: fake.open,
    chunkSize: KIB_256,
    ...setup.options,
  });

  const session = storage.operations.write.createSession({
    key: "intro.mp4",
    mode: "upsert",
    source: input,
    metadata: { contentType: "video/mp4", custom: {} },
  });

  const run = () =>
    session.run({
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
    });

  return { fake, calls, progress, run };
};

test("a file goes up in chunks of chunkSize, each naming its bytes in Content-Range, and the bucket holds every byte", async () => {
  const { videos, fake } = createPorter();

  const outcome = await videos.file("intro.mp4").write(video(), {
    mode: "create",
    metadata: { custom: { album: "summer" } },
  }).result;

  expect(outcome).toMatchObject({ status: "succeeded", effect: "committed" });
  expect(fake.opened).toEqual([
    {
      key: "intro.mp4",
      mode: "create",
      size: SIZE,
      contentType: "video/mp4",
      custom: { album: "summer" },
    },
  ]);
  expect(fake.sent).toEqual([
    { url: getUrl(1), ...chunk(0, 262_143) },
    { url: getUrl(1), ...chunk(262_144, 524_287) },
    { url: getUrl(1), ...chunk(524_288, 655_359) },
  ]);
  expect(isVideo(fake.objects.get("intro.mp4"))).toBe(true);
});

test("by default a chunk is 8 MiB", async () => {
  const size = 8_388_608 + 1;

  const { fake, run } = createLoggedSession(
    { options: { chunkSize: undefined } },
    source.bytes(new Uint8Array(size)),
  );

  await run();

  expect(getSent(fake)).toEqual([
    chunk(0, 8_388_607, size),
    chunk(8_388_608, 8_388_608, size),
  ]);
});

test("the effect stays none while chunks upload, turns unknown before the last one leaves, and the upload commits on its 200", async () => {
  const { calls, run } = createLoggedSession();

  await run();

  expect(calls).toEqual([
    "stage transferring",
    "PUT bytes 0-262143/655360",
    "PUT bytes 262144-524287/655360",
    "effect unknown",
    "PUT bytes 524288-655359/655360",
  ]);
});

test("a retry after a dropped chunk asks the bucket where it stands and sends only what it did not keep", async () => {
  const { videos, fake, clock } = createPorter({
    faults: { 2: { kind: "drop", bytes: 100_000 } },
  });

  const transfer = videos.file("intro.mp4").write(video(), { mode: "create" });

  expect(await settle(transfer, clock)).toMatchObject({
    status: "succeeded",
    attempt: 2,
  });
  expect(getSent(fake)).toEqual([
    chunk(0, 262_143),
    chunk(262_144, 524_287),
    query(),
    chunk(362_144, 624_287),
    chunk(624_288, 655_359),
  ]);
  expect(fake.opened).toHaveLength(1);
  expect(isVideo(fake.objects.get("intro.mp4"))).toBe(true);
});

test("a bucket that kept fewer bytes than a chunk carried gets the rest from its offset in the same attempt", async () => {
  const { videos, fake } = createPorter({
    faults: { 1: { kind: "keep", bytes: 131_072 } },
  });

  expect(
    await videos.file("intro.mp4").write(video(), { mode: "create" }).result,
  ).toMatchObject({ status: "succeeded", attempt: 1 });
  expect(getSent(fake)).toEqual([
    chunk(0, 262_143),
    chunk(131_072, 393_215),
    chunk(393_216, 655_359),
  ]);
  expect(isVideo(fake.objects.get("intro.mp4"))).toBe(true);
});

test("a 308 to the last chunk or to a status query turns the effect back to none, since nothing exists at the key yet", async () => {
  const { calls, run } = createLoggedSession({
    faults: {
      3: { kind: "keep", bytes: 65_536 },
      4: { kind: "drop", bytes: 0 },
    },
  });

  await expect(run()).rejects.toMatchObject({ code: "NETWORK" });
  await run();

  expect(calls.slice(3)).toEqual([
    "effect unknown",
    "PUT bytes 524288-655359/655360",
    "effect none",
    "effect unknown",
    "PUT bytes 589824-655359/655360",
    "PUT bytes */655360",
    "effect none",
    "stage transferring",
    "effect unknown",
    "PUT bytes 589824-655359/655360",
  ]);
});

test("a 308 that kept none of a chunk fails UNAVAILABLE rather than sending it forever, and the retry resumes", async () => {
  const { videos, fake, clock } = createPorter({
    faults: {
      2: {
        kind: "answer",
        response: answer(308, { range: "bytes=0-262143" }),
      },
    },
  });

  const transfer = videos.file("intro.mp4").write(video(), { mode: "create" });
  const errors: PorterErrorCode[] = [];

  transfer.state.subscribe(() => {
    const state = transfer.state.get();

    if (state.status === "retrying") {
      errors.push(state.error.code);
    }
  });

  expect(await settle(transfer, clock)).toMatchObject({
    status: "succeeded",
    attempt: 2,
  });
  expect(errors).toEqual(["UNAVAILABLE"]);
  expect(getSent(fake)).toEqual([
    chunk(0, 262_143),
    chunk(262_144, 524_287),
    query(),
    chunk(262_144, 524_287),
    chunk(524_288, 655_359),
  ]);
});

test("three 308s in a row that keep under half of their chunk fail UNAVAILABLE instead of sending the file a byte at a time", async () => {
  const { videos, fake } = createPorter({
    faults: {
      1: { kind: "keep", bytes: 1 },
      2: { kind: "keep", bytes: 1 },
      3: { kind: "keep", bytes: 1 },
    },
    attempts: 1,
  });

  expect(
    await videos.file("intro.mp4").write(video(), { mode: "create" }).result,
  ).toMatchObject({
    status: "failed",
    effect: "none",
    error: { code: "UNAVAILABLE" },
  });
  expect(getSent(fake)).toEqual([
    chunk(0, 262_143),
    chunk(1, 262_144),
    chunk(2, 262_145),
  ]);
});

test("a chunk the bucket kept at least half of resets the count of slow acknowledgements", async () => {
  const { videos, fake } = createPorter({
    faults: {
      1: { kind: "keep", bytes: 1 },
      2: { kind: "keep", bytes: 1 },
      3: { kind: "keep", bytes: 131_072 },
      4: { kind: "keep", bytes: 1 },
      5: { kind: "keep", bytes: 1 },
    },
    attempts: 1,
  });

  expect(
    await videos.file("intro.mp4").write(video(), { mode: "create" }).result,
  ).toMatchObject({ status: "succeeded", attempt: 1 });
  expect(fake.sent).toHaveLength(7);
});

test("a Range header that does not fit the upload fails PROVIDER before another byte is sent", async () => {
  for (const range of ["bytes=0-655359", "bytes=5-10", "0-10"]) {
    const { videos, fake } = createPorter({
      faults: { 1: { kind: "answer", response: answer(308, { range }) } },
    });

    expect(
      await videos.file("intro.mp4").write(video(), { mode: "create" }).result,
    ).toMatchObject({
      status: "failed",
      effect: "none",
      error: { code: "PROVIDER" },
    });
    expect(fake.sent).toHaveLength(1);
  }
});

test("progress runs through each chunk in flight and back to the bucket's offset, within the file's size", async () => {
  const { progress, run } = createLoggedSession({
    faults: { 1: { kind: "keep", bytes: 131_072 } },
  });

  await run();

  expect(progress).toEqual(
    [
      0, 131_072, 262_144, 131_072, 262_144, 393_216, 393_216, 524_288, 655_360,
    ].map((transferred) => [transferred, SIZE]),
  );
});

test("a create the bucket refuses with 412 fails ALREADY_EXISTS with effect none and keeps the live object", async () => {
  const { videos, fake } = createPorter();
  const live = new Uint8Array([1, 2, 3]);

  fake.objects.set("intro.mp4", live);

  expect(
    await videos.file("intro.mp4").write(video(), { mode: "create" }).result,
  ).toMatchObject({
    status: "failed",
    effect: "none",
    error: {
      code: "ALREADY_EXISTS",
      message: "Cloud Storage answered HTTP 412.",
    },
  });
  expect(fake.objects.get("intro.mp4")).toBe(live);
  expect(fake.sent).toHaveLength(3);
});

test("a session found expired when a retry asks for it is opened anew, and the file is sent from its first byte", async () => {
  for (const status of [404, 410]) {
    const { videos, fake, clock } = createPorter({
      faults: {
        2: { kind: "drop", bytes: 0 },
        3: { kind: "answer", response: answer(status) },
      },
    });

    const transfer = videos
      .file("intro.mp4")
      .write(video(), { mode: "create" });

    expect(await settle(transfer, clock)).toMatchObject({
      status: "succeeded",
      attempt: 2,
    });
    expect(fake.opened).toHaveLength(2);
    expect(fake.sent).toEqual([
      { url: getUrl(1), ...chunk(0, 262_143) },
      { url: getUrl(1), ...chunk(262_144, 524_287) },
      { url: getUrl(1), ...query() },
      { url: getUrl(2), ...chunk(0, 262_143) },
      { url: getUrl(2), ...chunk(262_144, 524_287) },
      { url: getUrl(2), ...chunk(524_288, 655_359) },
    ]);
  }
});

test("a transport that refuses to send the last chunk leaves the effect none", async () => {
  const { videos } = createPorter({ faults: { 3: { kind: "unsupported" } } });

  expect(
    await videos.file("intro.mp4").write(video(), { mode: "create" }).result,
  ).toMatchObject({
    status: "failed",
    effect: "none",
    error: { code: "UNSUPPORTED" },
  });
});

test("an answer to the last chunk that is no commit, no 308 and no error, such as a 202, may have completed the upload", async () => {
  const { videos } = createPorter({
    faults: { 3: { kind: "answer", response: answer(202) } },
  });

  expect(
    await videos.file("intro.mp4").write(video(), { mode: "create" }).result,
  ).toMatchObject({
    status: "failed",
    effect: "unknown",
    error: { code: "PROVIDER" },
  });
});

test("a session gone after its last chunk left fails NOT_FOUND with effect unknown, since that chunk may have completed it", async () => {
  const { videos, fake, clock } = createPorter({
    faults: {
      3: { kind: "drop", bytes: 0 },
      4: { kind: "answer", response: answer(410) },
    },
  });

  const transfer = videos.file("intro.mp4").write(video(), { mode: "upsert" });

  expect(await settle(transfer, clock)).toMatchObject({
    status: "failed",
    effect: "unknown",
    error: { code: "NOT_FOUND" },
  });
  expect(fake.opened).toHaveLength(1);
});

test("a chunk answered 404 or 410 fails NOT_FOUND with effect none, and is not retried", async () => {
  for (const status of [404, 410]) {
    const { videos, fake } = createPorter({
      faults: { 2: { kind: "answer", response: answer(status) } },
    });

    expect(
      await videos.file("intro.mp4").write(video(), { mode: "create" }).result,
    ).toMatchObject({
      status: "failed",
      attempt: 1,
      effect: "none",
      error: { code: "NOT_FOUND" },
    });
    expect(fake.opened).toHaveLength(1);
  }
});

test("a lost answer to the last chunk: a create fails unknown, an upsert asks the bucket and finds the object without sending again", async () => {
  for (const mode of ["create", "upsert"] satisfies WriteMode[]) {
    const { videos, fake, clock } = createPorter({
      faults: { 3: { kind: "drop", bytes: 131_072 } },
    });

    const transfer = videos.file("intro.mp4").write(video(), { mode });
    const outcome = await settle(transfer, clock);

    expect(isVideo(fake.objects.get("intro.mp4"))).toBe(true);

    if (mode === "create") {
      expect(outcome).toMatchObject({
        status: "failed",
        effect: "unknown",
        error: { code: "NETWORK" },
      });
      expect(fake.sent).toHaveLength(3);

      continue;
    }

    expect(outcome).toMatchObject({
      status: "succeeded",
      effect: "committed",
      attempt: 2,
    });
    expect(getSent(fake).at(-1)).toEqual(query());
    expect(fake.sent).toHaveLength(4);
  }
});

test("cancelling aborts the chunk in flight and claims no rollback: none before the last chunk, unknown during it", async () => {
  for (const [held, effect] of [
    [2, "none"],
    [3, "unknown"],
  ] satisfies [number, string][]) {
    const fake = createFakeGcs({ [held]: { kind: "hold" } });
    const signals: AbortSignal[] = [];
    let transfer: Transfer | null = null;

    const transport: HttpTransport<"bytes" | "uri"> = {
      sources: fake.transport.sources,
      send: (request, context) => {
        const sent = fake.transport.send(request, context);

        signals.push(context.signal);

        if (fake.sent.length === held) {
          transfer?.cancel();
        }

        return sent;
      },
    };

    const porter = new Porter({
      storages: {
        videos: gcs({
          transport,
          modes: ["upsert"],
          open: fake.open,
          chunkSize: KIB_256,
        }),
      },
    });

    transfer = porter
      .storage("videos")
      .file("intro.mp4")
      .write(video(), { mode: "upsert" });

    expect(await transfer.result).toMatchObject({
      status: "cancelled",
      effect,
    });
    expect(signals.at(-1)?.aborted).toBe(true);
    expect(fake.sent).toHaveLength(held);
    expect(fake.objects.has("intro.mp4")).toBe(false);
  }
});

test("complete confirms by the bucket's answer after the commit, and a failed confirmation is retried without sending a byte again", async () => {
  const receipts: GcsUploadReceipt[] = [];

  const { videos, fake, clock } = createPorter({
    options: {
      complete: async (receipt) => {
        receipts.push(receipt);

        if (receipts.length === 1) {
          throw new PorterError({ code: "NETWORK" });
        }

        return METADATA;
      },
    },
  });

  const transfer = videos.file("intro.mp4").write(video(), { mode: "create" });
  const stages: TransferStage[] = [];

  transfer.state.subscribe(() => {
    const state = transfer.state.get();

    if (state.status === "running" && stages.at(-1) !== state.stage) {
      stages.push(state.stage);
    }
  });

  expect(await settle(transfer, clock)).toMatchObject({
    status: "succeeded",
    attempt: 2,
    result: { completion: "application", metadata: METADATA },
  });
  expect(fake.sent).toHaveLength(3);
  expect(receipts).toHaveLength(2);
  expect(receipts[1]).toEqual(receipts[0]);
  expect(receipts[1]?.response).toBe(receipts[0]?.response);
  expect(receipts[0]).toMatchObject({
    intent: { key: "intro.mp4", mode: "create", size: SIZE },
    response: { status: 200 },
  });
  expect(receipts[0]?.response.body).toContain(
    `"name":"intro.mp4","bucket":"bucket","size":"${SIZE}"`,
  );
  // The retry only confirms, so it starts at finalizing.
  expect(stages).toEqual(["preparing", "transferring", "finalizing"]);
});

test("a 200 whose object holds fewer bytes than were sent fails PROVIDER and may exist, never committed", async () => {
  const partial = answer(
    200,
    { "content-type": "application/json; charset=UTF-8" },
    JSON.stringify({ kind: "storage#object", size: KIB_256.toString() }),
  );

  const { videos, clock } = createPorter({
    faults: { 1: { kind: "answer", response: partial } },
    attempts: 1,
  });

  const transfer = videos.file("intro.mp4").write(video(), { mode: "upsert" });

  expect(await settle(transfer, clock)).toMatchObject({
    status: "failed",
    effect: "unknown",
    error: {
      code: "PROVIDER",
      message: `Cloud Storage holds ${KIB_256} of the ${SIZE} bytes sent.`,
    },
  });
});

test("without complete, the bucket's 200 completes the write with what the application said", async () => {
  const { videos } = createPorter();

  expect(
    await videos.file("intro.mp4").write(video(), {
      mode: "create",
      metadata: { custom: { album: "summer" } },
    }).result,
  ).toMatchObject({
    status: "succeeded",
    result: {
      completion: "provider",
      metadata: {
        size: SIZE,
        contentType: "video/mp4",
        modified: null,
        custom: { album: "summer" },
      },
    },
  });
});

const REFUSALS: [number, PorterErrorCode][] = [
  [401, "UNAUTHORIZED"],
  [403, "UNAUTHORIZED"],
  [404, "NOT_FOUND"],
  [408, "UNAVAILABLE"],
  [410, "NOT_FOUND"],
  [412, "ALREADY_EXISTS"],
  [429, "RATE_LIMITED"],
  [400, "PROVIDER"],
  [500, "UNAVAILABLE"],
  [503, "UNAVAILABLE"],
];

test("each failing status maps to its code, and the message names only the status", async () => {
  for (const [status, code] of REFUSALS) {
    const { videos } = createPorter({
      faults: {
        1: {
          kind: "answer",
          response: answer(status, {}, '{"error":{"message":"secret"}}'),
        },
      },
      attempts: 1,
    });

    expect(
      await videos.file("intro.mp4").write(video(), { mode: "create" }).result,
    ).toMatchObject({
      status: "failed",
      effect: "none",
      error: { code, message: `Cloud Storage answered HTTP ${status}.` },
    });
  }
});

test("a refused last chunk resets the effect to none; a server error to it leaves the effect unknown", async () => {
  for (const [status, effect] of [
    [403, "none"],
    [503, "unknown"],
  ] satisfies [number, string][]) {
    const { videos } = createPorter({
      faults: { 3: { kind: "answer", response: answer(status) } },
    });

    expect(
      await videos.file("intro.mp4").write(video(), { mode: "create" }).result,
    ).toMatchObject({ status: "failed", effect });
  }
});

test("Retry-After in seconds or as a date sets when the retry runs", async () => {
  for (const [header, delay] of [
    ["2", 2_000],
    [new Date(5_000).toUTCString(), 5_000],
  ] satisfies [string, number][]) {
    const { videos, clock } = createPorter({
      faults: {
        1: {
          kind: "answer",
          response: answer(429, { "retry-after": header }),
        },
      },
    });

    const transfer = videos
      .file("intro.mp4")
      .write(video(), { mode: "create" });

    const next: number[] = [];

    transfer.state.subscribe(() => {
      const state = transfer.state.get();

      if (state.status === "retrying") {
        next.push(state.next.at);
      }
    });

    expect(await settle(transfer, clock)).toMatchObject({
      status: "succeeded",
    });
    expect(next).toEqual([delay]);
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
    const { videos, clock } = createPorter({
      faults: {
        1: {
          kind: "answer",
          response: answer(429, { "retry-after": header }),
        },
      },
    });

    const transfer = videos
      .file("intro.mp4")
      .write(video(), { mode: "create" });

    const next: number[] = [];

    transfer.state.subscribe(() => {
      const state = transfer.state.get();

      if (state.status === "retrying") {
        next.push(state.next.at);
      }
    });

    await settle(transfer, clock);

    expect(next).toEqual([250]);
  }
});

test("an empty file is finalized by one PUT with Content-Range bytes */0, unknown before it leaves", async () => {
  const { fake, calls, run } = createLoggedSession({}, video(0));

  await run();

  expect(calls).toEqual([
    "stage transferring",
    "effect unknown",
    "PUT bytes */0",
  ]);
  expect(getSent(fake)).toEqual([
    {
      headers: { "Content-Range": "bytes */0" },
      range: { offset: 0, length: 0 },
    },
  ]);
  expect(fake.objects.get("intro.mp4")).toEqual(new Uint8Array());
});

test("an empty file's retry asks with the same bytes */0 that finalizes it, so the query may itself complete the upload", async () => {
  const { fake, calls, run } = createLoggedSession(
    { faults: { 1: { kind: "answer", response: answer(429) } } },
    video(0),
  );

  await expect(run()).rejects.toMatchObject({ code: "RATE_LIMITED" });
  await run();

  expect(calls.slice(4)).toEqual(["effect unknown", "PUT bytes */0"]);
  expect(fake.objects.get("intro.mp4")).toEqual(new Uint8Array());
});

test("a source of unknown size fails UNSUPPORTED before a session is opened", async () => {
  const { videos, fake } = createPorter();

  expect(
    await videos
      .file("intro.mp4")
      .write(source.uri("file:///intro.mp4"), { mode: "create" }).result,
  ).toMatchObject({
    status: "failed",
    effect: "none",
    error: { code: "UNSUPPORTED" },
  });
  expect(fake.calls()).toBe(0);
});

test("constructing the storage and a session calls the backend and the bucket nothing", () => {
  const { fake } = createLoggedSession();

  expect(fake.calls()).toBe(0);
});

const getThrown = (callback: () => void) => {
  try {
    callback();
  } catch (error) {
    return error;
  }

  return null;
};

test("a chunkSize Cloud Storage would refuse throws INVALID_CONFIGURATION when the storage is created", () => {
  const { transport, open } = createFakeGcs();

  for (const chunkSize of [
    0,
    -KIB_256,
    KIB_256 - 1,
    KIB_256 * 1.5,
    KIB_256 + 0.5,
    Number.NaN,
    Number.POSITIVE_INFINITY,
  ]) {
    expect(
      getThrown(() => gcs({ transport, modes: ["upsert"], open, chunkSize })),
    ).toMatchObject({ code: "INVALID_CONFIGURATION" });
  }

  for (const chunkSize of [KIB_256, 32 * KIB_256]) {
    expect(
      getThrown(() => gcs({ transport, modes: ["upsert"], open, chunkSize })),
    ).toBeNull();
  }
});

// The first attempt of an empty file is refused, so the second begins with the question how far it got.
test.each<[number, number, "succeeded" | "failed", PorterErrorCode | null]>([
  [429, 3, "succeeded", null],
  [403, 2, "failed", "UNAUTHORIZED"],
])(
  "an empty create whose status query is refused with %i kept nothing, and says so",
  async (status, attempt, ended, code) => {
    const fake = createFakeGcs({
      1: { kind: "answer", response: answer(429) },
      2: { kind: "answer", response: answer(status) },
    });

    const outcome = await new Porter({
      storages: {
        videos: gcs({
          transport: fake.transport,
          modes: ["create"],
          open: fake.open,
        }),
      },
      retry: { attempts: 3, delay: { base: 0, maximum: 0 } },
    })
      .storage("videos")
      .file("empty.txt")
      .write(source.bytes(new Uint8Array()), { mode: "create" }).result;

    expect(outcome).toMatchObject({
      status: ended,
      attempt,
      effect: ended === "failed" ? "none" : "committed",
      ...(code === null ? {} : { error: { code } }),
    });
  },
);

test("an empty create whose expired session cannot be opened again kept nothing, and says so", async () => {
  const fake = createFakeGcs({
    1: { kind: "answer", response: answer(429) },
    2: { kind: "answer", response: answer(410) },
  });

  let opened = 0;

  const outcome = await new Porter({
    storages: {
      videos: gcs({
        transport: fake.transport,
        modes: ["create"],
        open: (intent) => {
          opened += 1;

          if (opened === 2) {
            return Promise.reject(new Error("The backend refused."));
          }

          return fake.open(intent);
        },
      }),
    },
    retry: { attempts: 3, delay: { base: 0, maximum: 0 } },
  })
    .storage("videos")
    .file("empty.txt")
    .write(source.bytes(new Uint8Array()), { mode: "create" }).result;

  expect(opened).toBe(2);
  expect(outcome).toMatchObject({ status: "failed", effect: "none" });
});

test("an empty upsert whose first answer says nothing keeps the unknown effect through a refused query, and opens no second session", async () => {
  const fake = createFakeGcs({
    1: { kind: "answer", response: answer(503) },
    2: { kind: "answer", response: answer(429) },
    3: { kind: "answer", response: answer(410) },
  });

  let opened = 0;

  const outcome = await new Porter({
    storages: {
      videos: gcs({
        transport: fake.transport,
        modes: ["upsert"],
        open: (intent) => {
          opened += 1;

          return fake.open(intent);
        },
      }),
    },
    retry: { attempts: 3, delay: { base: 0, maximum: 0 } },
  })
    .storage("videos")
    .file("empty.txt")
    .write(source.bytes(new Uint8Array()), { mode: "upsert" }).result;

  expect(outcome).toMatchObject({
    status: "failed",
    attempt: 3,
    effect: "unknown",
  });
  expect(opened).toBe(1);
});

// The question may complete an empty upload, and a 5xx does not say that it did not.
test("an empty create whose status query completes it and is answered 503 opens no second session, so the file is stored once", async () => {
  const fake = createFakeGcs({
    1: { kind: "answer", response: answer(429) },
    3: { kind: "answer", response: answer(410) },
  });

  let asked = 0;

  const outcome = await new Porter({
    storages: {
      videos: gcs({
        transport: {
          ...fake.transport,
          send: async (request, context) => {
            const answered = await fake.transport.send(request, context);

            asked += 1;

            if (asked === 2) {
              return answer(503);
            }

            return answered;
          },
        },
        modes: ["create"],
        open: fake.open,
      }),
    },
    retry: { attempts: 5, delay: { base: 0, maximum: 0 } },
  })
    .storage("videos")
    .file("empty.txt")
    .write(source.bytes(new Uint8Array()), { mode: "create" }).result;

  expect(fake.objects.get("empty.txt")).toEqual(new Uint8Array());
  expect(fake.opened).toHaveLength(1);
  expect(outcome).toMatchObject({
    status: "failed",
    attempt: 2,
    effect: "unknown",
    error: { code: "UNAVAILABLE" },
  });
});
