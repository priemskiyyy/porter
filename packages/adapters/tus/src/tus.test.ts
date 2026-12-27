import { Porter, source } from "@priemskiyyy/porter";
import type {
  DestinationEffect,
  PorterErrorCode,
  Transfer,
  TransferStage,
  WriteMode,
  WriteRequest,
} from "@priemskiyyy/porter";
import { createFakeTus } from "src/fakeTus.fixture";
import type { FakeFailure } from "src/fakeTus.fixture";
import { tus } from "src/tus";
import type { TusLike } from "src/types/TusLike";
import type { TusOptions } from "src/types/TusOptions";
import { expect, test } from "vitest";

const ENDPOINT = "https://tus.example/files/";
const FIRST = `${ENDPOINT}1`;
const SECOND = `${ENDPOINT}2`;
const BYTES = new TextEncoder().encode("0123456789");

type ExtraOptions = Omit<
  TusOptions<TusLike, WriteMode>,
  "sdk" | "endpoint" | "modes"
>;

const createPorter = (options: ExtraOptions = {}, attempts = 3) => {
  const fake = createFakeTus();

  const porter = new Porter({
    storages: {
      videos: tus({
        sdk: fake.sdk,
        endpoint: ENDPOINT,
        modes: ["create", "upsert"],
        ...options,
      }),
    },
    retry: { attempts, delay: { base: 0, maximum: 0 } },
  });

  const write = (mode: WriteMode = "upsert") =>
    porter
      .storage("videos")
      .file("intro.mp4")
      .write(source.bytes(BYTES, { contentType: "video/mp4" }), { mode });

  return { fake, porter, write };
};

const record = (transfer: Transfer) => {
  const effects: DestinationEffect[] = [];
  const stages: TransferStage[] = [];

  transfer.state.subscribe(() => {
    const state = transfer.state.get();

    if (effects.at(-1) !== state.effect) {
      effects.push(state.effect);
    }

    if (state.status === "running" && stages.at(-1) !== state.stage) {
      stages.push(state.stage);
    }
  });

  return { effects, stages };
};

const createRequest = (): WriteRequest<"bytes", "upsert"> => ({
  key: "intro.mp4",
  mode: "upsert",
  source: source.bytes(BYTES),
  metadata: { contentType: null, custom: {} },
});

test("a first attempt creates one upload and succeeds once the server holds every byte", async () => {
  const { fake, write } = createPorter();

  expect(await write().result).toMatchObject({
    status: "succeeded",
    effect: "committed",
    result: {
      key: "intro.mp4",
      metadata: {
        size: 10,
        contentType: "video/mp4",
        modified: null,
        custom: {},
      },
      completion: "provider",
    },
  });
  expect(fake.requests).toEqual([`POST ${ENDPOINT}`, `PATCH ${FIRST} 0`]);
  expect(fake.server.get(FIRST)).toMatchObject({ offset: 10, length: 10 });
});

test("a retry after a lost connection resumes the same upload from the server's offset", async () => {
  const { fake, write } = createPorter({ chunkSize: 4 });

  fake.fail({ method: "PATCH", offset: 4, status: null, received: 2 });

  expect(await write().result).toMatchObject({
    status: "succeeded",
    attempt: 2,
  });
  expect(fake.uploads.map(({ options }) => options.uploadUrl)).toEqual([
    null,
    FIRST,
  ]);
  expect(fake.requests).toEqual([
    `POST ${ENDPOINT}`,
    `PATCH ${FIRST} 0`,
    `PATCH ${FIRST} 4`,
    `HEAD ${FIRST}`,
    `PATCH ${FIRST} 6`,
  ]);
});

test("the effect is none while chunks upload, unknown once every byte left, then committed", async () => {
  const { write } = createPorter({ chunkSize: 4 });
  const transfer = write();
  const { effects } = record(transfer);

  await transfer.result;

  expect(effects).toEqual(["none", "unknown", "committed"]);
});

test("the stage is preparing until the server named the upload, then transferring", async () => {
  const { write } = createPorter();
  const transfer = write();
  const { stages } = record(transfer);

  await transfer.result;

  expect(stages).toEqual(["preparing", "transferring"]);
});

test("a lost answer to the last chunk leaves the effect unknown, and create does not send again", async () => {
  const { fake, write } = createPorter();

  fake.fail({ method: "PATCH", status: null, received: 10 });

  expect(await write("create").result).toMatchObject({
    status: "failed",
    effect: "unknown",
    attempt: 1,
    error: { code: "NETWORK" },
  });
  expect(fake.server.get(FIRST)).toMatchObject({ offset: 10, length: 10 });
});

test("an upsert whose last answer was lost finds the upload complete and sends nothing again", async () => {
  const { fake, write } = createPorter();

  fake.fail({ method: "PATCH", status: null, received: 10 });

  expect(await write("upsert").result).toMatchObject({
    status: "succeeded",
    attempt: 2,
  });
  expect(fake.requests).toEqual([
    `POST ${ENDPOINT}`,
    `PATCH ${FIRST} 0`,
    `HEAD ${FIRST}`,
  ]);
});

test("an upload the server expired between attempts is created anew by the resuming attempt", async () => {
  const { fake, write } = createPorter({ chunkSize: 4 });

  fake.fail({ method: "PATCH", offset: 4, status: null });

  const transfer = write();

  transfer.state.subscribe(() => {
    if (transfer.state.get().status === "retrying") {
      fake.server.clear();
    }
  });

  expect(await transfer.result).toMatchObject({ status: "succeeded" });
  expect(fake.uploads.map(({ options }) => options.uploadUrl)).toEqual([
    null,
    FIRST,
  ]);
  expect(fake.requests.slice(3, 5)).toEqual([
    `HEAD ${FIRST}`,
    `POST ${ENDPOINT}`,
  ]);
  expect(fake.server.get(SECOND)).toMatchObject({ offset: 10 });
});

test("an upload expired mid-transfer fails NOT_FOUND with effect none, and is not retried", async () => {
  const { fake, write } = createPorter({ chunkSize: 4 });

  fake.fail({ method: "PATCH", offset: 4, status: 404 });

  expect(await write().result).toMatchObject({
    status: "failed",
    attempt: 1,
    effect: "none",
    error: { code: "NOT_FOUND" },
  });
  expect(fake.uploads).toHaveLength(1);
});

test("a stale offset answered 409 is retried, and the retry resumes at the server's offset", async () => {
  const { fake, write } = createPorter({ chunkSize: 4 });

  fake.fail({ method: "PATCH", offset: 4, status: 409 });

  expect(await write().result).toMatchObject({
    status: "succeeded",
    attempt: 2,
  });
  expect(fake.requests.slice(3)).toEqual([
    `HEAD ${FIRST}`,
    `PATCH ${FIRST} 4`,
    `PATCH ${FIRST} 8`,
  ]);
});

test("cancelling aborts the upload without terminating it", async () => {
  const { fake, write } = createPorter({ chunkSize: 4 });
  const transfer = write();

  transfer.state.subscribe(() => {
    const state = transfer.state.get();

    if (state.status === "running" && state.stage === "transferring") {
      transfer.cancel();
    }
  });

  expect(await transfer.result).toMatchObject({
    status: "cancelled",
    effect: "none",
  });
  expect(fake.uploads.map(({ terminate }) => terminate)).toEqual([false]);
  expect(fake.server.has(FIRST)).toBe(true);
  expect(fake.requests).toEqual([`POST ${ENDPOINT}`]);
});

test("a cancel that lands before the source opens sends no request, although the SDK clears its own abort once the source is open", async () => {
  const { fake, write } = createPorter();
  const held = fake.hold("OPEN");
  const transfer = write();

  await held.arrived;
  transfer.cancel();
  held.release();
  await fake.settled();

  expect(await transfer.result).toMatchObject({
    status: "cancelled",
    effect: "none",
  });
  expect(fake.uploads.map(({ terminate }) => terminate)).toEqual([false]);
  expect(fake.requests).toEqual([]);
  expect(fake.server.size).toBe(0);
});

test("a cancel while the only PATCH is on the wire ends unknown: the server may hold every byte", async () => {
  const { fake, write } = createPorter();
  const held = fake.hold("PATCH", 0);
  const transfer = write();

  await held.arrived;
  transfer.cancel();
  held.release();
  await fake.settled();

  expect(await transfer.result).toMatchObject({
    status: "cancelled",
    effect: "unknown",
  });
});

test("a cancel while the last chunk is on the wire ends unknown, and while an earlier chunk is, none", async () => {
  const effects: DestinationEffect[] = [];

  for (const [chunkSize, offset] of [
    [4, 8],
    [4, 4],
    [5, 5],
    [5, 0],
  ] satisfies [number, number][]) {
    const { fake, write } = createPorter({ chunkSize });
    const held = fake.hold("PATCH", offset);
    const transfer = write();

    await held.arrived;
    transfer.cancel();
    held.release();
    await fake.settled();
    effects.push((await transfer.result).effect);
  }

  expect(effects).toEqual(["unknown", "none", "unknown", "none"]);
});

test("a create write of one PATCH that loses the connection mid-body is not retried, since the last chunk may have completed the upload", async () => {
  const { fake, write } = createPorter();

  fake.fail({ method: "PATCH", status: null, received: 3 });

  expect(await write("create").result).toMatchObject({
    status: "failed",
    effect: "unknown",
    attempt: 1,
    error: { code: "NETWORK" },
  });
});

test("a create write loses the connection in an earlier chunk and resumes at the server's offset", async () => {
  const { fake, write } = createPorter({ chunkSize: 4 });

  fake.fail({ method: "PATCH", offset: 4, status: null, received: 2 });

  expect(await write("create").result).toMatchObject({
    status: "succeeded",
    attempt: 2,
  });
  expect(fake.requests.slice(-2)).toEqual([
    `HEAD ${FIRST}`,
    `PATCH ${FIRST} 6`,
  ]);
});

test("a zero-byte URI whose size the write did not state is unknown once its creation request may have left", async () => {
  const { fake, porter } = createPorter();

  fake.seed("file:///picker/empty.txt", 0);
  fake.fail({ method: "POST", status: null });

  expect(
    await porter
      .storage("videos")
      .file("empty.txt")
      .write(source.uri("file:///picker/empty.txt"), { mode: "create" }).result,
  ).toMatchObject({
    status: "failed",
    effect: "unknown",
    error: { code: "NETWORK" },
  });
});

test("a URI of unstated size that is not empty is retried in create when its creation request is lost", async () => {
  const { fake, porter } = createPorter({ chunkSize: 4 });

  fake.seed("file:///picker/clip.mov", 10);
  fake.fail({ method: "POST", status: null });

  expect(
    await porter
      .storage("videos")
      .file("clip.mov")
      .write(source.uri("file:///picker/clip.mov"), { mode: "create" }).result,
  ).toMatchObject({ status: "succeeded", attempt: 2 });
});

test("a metadata key that is empty, has a space or a comma, or is not ASCII fails UNSUPPORTED before any request", async () => {
  const answers: { code: PorterErrorCode; effect: DestinationEffect }[] = [];

  for (const key of ["", "object name", "a,b", "objectNamé"]) {
    const { fake, write } = createPorter(
      { metadata: () => ({ [key]: "v" }) },
      1,
    );

    const outcome = await write().result;

    expect(fake.requests).toEqual([]);

    if (outcome.status === "failed") {
      answers.push({ code: outcome.error.code, effect: outcome.effect });
    }
  }

  expect(answers).toEqual(
    Array.from({ length: 4 }, () => ({ code: "UNSUPPORTED", effect: "none" })),
  );
});

test("a metadata key of printable ASCII is sent with its value", async () => {
  const { fake, write } = createPorter({
    metadata: () => ({ bucketName: "videos", "x-object.name": "clips/a" }),
  });

  await write().result;

  expect(fake.uploads.map(({ options }) => options.metadata)).toEqual([
    { bucketName: "videos", "x-object.name": "clips/a" },
  ]);
});

test("the SDK neither retries nor stores fingerprints: Porter owns both", async () => {
  const { fake, write } = createPorter();

  await write().result;

  const [upload] = fake.uploads;

  expect(upload?.options).toMatchObject({
    retryDelays: null,
    storeFingerprintForResuming: false,
  });
});

test("chunkSize is handed over only when set", async () => {
  const unset = createPorter();
  const set = createPorter({ chunkSize: 6_291_456 });

  await unset.write().result;
  await set.write().result;

  expect(
    unset.fake.uploads.map(({ options }) => "chunkSize" in options),
  ).toEqual([false]);
  expect(set.fake.uploads.map(({ options }) => options.chunkSize)).toEqual([
    6_291_456,
  ]);
});

test("a chunkSize that is not a positive integer throws INVALID_CONFIGURATION", () => {
  const fake = createFakeTus();

  for (const chunkSize of [
    0,
    -1,
    0.5,
    1.5,
    Number.NaN,
    Number.POSITIVE_INFINITY,
  ]) {
    expect(() =>
      tus({ sdk: fake.sdk, endpoint: ENDPOINT, modes: ["upsert"], chunkSize }),
    ).toThrow(
      expect.objectContaining({
        code: "INVALID_CONFIGURATION",
        message: "chunkSize must be a positive integer number of bytes.",
      }),
    );
  }
});

test("the metadata and headers functions receive the request, and what they answer is sent", async () => {
  const seen: WriteRequest<"blob" | "bytes" | "uri", WriteMode>[] = [];

  const { fake, porter } = createPorter({
    metadata: (request) => {
      seen.push(request);

      return { bucketName: "videos", objectName: request.key };
    },
    headers: (request) => {
      seen.push(request);

      return { "x-upsert": request.mode === "upsert" ? "true" : "false" };
    },
  });

  await porter
    .storage("videos")
    .scope("clips")
    .file("intro.mp4")
    .write(source.bytes(BYTES), {
      mode: "create",
      metadata: { contentType: "video/mp4" },
    }).result;

  expect(seen).toHaveLength(2);
  expect(seen[0]).toBe(seen[1]);
  expect(seen[0]).toMatchObject({
    key: "clips/intro.mp4",
    mode: "create",
    source: { kind: "bytes", size: 10 },
    metadata: { contentType: "video/mp4" },
  });
  expect(fake.server.get(FIRST)).toEqual({
    length: 10,
    offset: 10,
    metadata: { bucketName: "videos", objectName: "clips/intro.mp4" },
    headers: { "x-upsert": "false" },
  });
});

test("the default metadata names the file, its type when known, and its key", async () => {
  const { fake, porter } = createPorter();
  const clips = porter.storage("videos").scope("clips");

  await clips
    .file("typed.mp4")
    .write(source.bytes(BYTES, { contentType: "video/mp4" }), {
      mode: "upsert",
    }).result;
  await clips.file("plain.bin").write(source.bytes(BYTES), { mode: "upsert" })
    .result;

  expect(fake.uploads.map(({ options }) => options.metadata)).toEqual([
    { filename: "typed.mp4", filetype: "video/mp4", key: "clips/typed.mp4" },
    { filename: "plain.bin", key: "clips/plain.bin" },
  ]);
  expect(fake.uploads.map(({ options }) => options.headers)).toEqual([{}, {}]);
});

test("bytes are sent as a Blob of the write's effective content type", async () => {
  const { fake, porter } = createPorter();

  await porter
    .storage("videos")
    .file("intro.webm")
    .write(source.bytes(BYTES, { contentType: "video/mp4" }), {
      mode: "upsert",
      metadata: { contentType: "video/webm" },
    }).result;

  const file = fake.uploads[0]?.file;

  expect(file).toBeInstanceOf(Blob);

  if (file instanceof Blob) {
    expect(file.type).toBe("video/webm");
    expect(new Uint8Array(await file.arrayBuffer())).toEqual(BYTES);
  }
});

test("a Blob is handed over as it is", async () => {
  const { fake, porter } = createPorter();
  const blob = new Blob([BYTES], { type: "video/mp4" });

  await porter
    .storage("videos")
    .file("intro.mp4")
    .write(source.blob(blob), { mode: "upsert" }).result;

  expect(fake.uploads.map(({ file }) => file)).toEqual([blob]);
  expect(fake.uploads[0]?.file).toBe(blob);
});

test("a URI is handed over as React Native's { uri, name, type } file", async () => {
  const { fake, porter } = createPorter();

  fake.seed("file:///picker/IMG_0001.mov", 10);

  const outcome = await porter
    .storage("videos")
    .scope("clips")
    .file("intro.mov")
    .write(
      source.uri("file:///picker/IMG_0001.mov", {
        contentType: "video/quicktime",
      }),
      { mode: "upsert" },
    ).result;

  expect(fake.uploads.map(({ file }) => file)).toEqual([
    {
      uri: "file:///picker/IMG_0001.mov",
      name: "intro.mov",
      type: "video/quicktime",
    },
  ]);
  expect(outcome).toMatchObject({
    status: "succeeded",
    result: { metadata: { size: 10, contentType: "video/quicktime" } },
  });
});

test("a URI the SDK cannot open fails SOURCE_UNREADABLE before any request", async () => {
  const { fake, porter } = createPorter();

  expect(
    await porter
      .storage("videos")
      .file("gone.mov")
      .write(source.uri("file:///picker/gone.mov"), { mode: "upsert" }).result,
  ).toMatchObject({
    status: "failed",
    effect: "none",
    error: { code: "SOURCE_UNREADABLE" },
  });
  expect(fake.requests).toEqual([]);
});

test("each failing status maps to its code, with the SDK's error as cause and not in the message", async () => {
  const cases: [FakeFailure, PorterErrorCode][] = [
    [{ method: "POST", status: 401 }, "UNAUTHORIZED"],
    [{ method: "POST", status: 403 }, "UNAUTHORIZED"],
    [{ method: "POST", status: 404 }, "NOT_FOUND"],
    [{ method: "POST", status: 408 }, "UNAVAILABLE"],
    [{ method: "POST", status: 409 }, "ALREADY_EXISTS"],
    [{ method: "PATCH", status: 409 }, "UNAVAILABLE"],
    [{ method: "PATCH", status: 410 }, "NOT_FOUND"],
    [{ method: "POST", status: 412 }, "PROVIDER"],
    [{ method: "POST", status: 413 }, "SIZE_LIMIT"],
    [{ method: "PATCH", status: 423 }, "UNAVAILABLE"],
    [{ method: "POST", status: 429 }, "RATE_LIMITED"],
    [{ method: "PATCH", status: 460 }, "PROVIDER"],
    [{ method: "PATCH", status: 500 }, "UNAVAILABLE"],
    [{ method: "POST", status: 503 }, "UNAVAILABLE"],
    [{ method: "PATCH", status: null }, "NETWORK"],
  ];

  const answers: ({ code: PorterErrorCode; message: string } | null)[] = [];

  for (const [failure] of cases) {
    const { fake, write } = createPorter({}, 1);

    fake.fail(failure);

    const outcome = await write().result;

    if (outcome.status !== "failed") {
      answers.push(null);
      continue;
    }

    expect(outcome.error.cause).toBeInstanceOf(Error);
    answers.push({
      code: outcome.error.code,
      message: outcome.error.message,
    });
  }

  expect(answers.map((answer) => answer?.code)).toEqual(
    cases.map(([, code]) => code),
  );
  expect(answers.map((answer) => answer?.message.includes("tus:"))).toEqual(
    cases.map(() => false),
  );
  expect(answers[0]?.message).toBe("The tus server answered HTTP 401.");
});

test("a refused last chunk resets the effect to none; a 409 or a lock or a server error leaves it unknown", async () => {
  const effects: DestinationEffect[] = [];

  for (const status of [403, 409, 413, 460, 423, 500]) {
    const { fake, write } = createPorter({}, 1);

    fake.fail({ method: "PATCH", status });
    effects.push((await write().result).effect);
  }

  expect(effects).toEqual([
    "none",
    "unknown",
    "none",
    "none",
    "unknown",
    "unknown",
  ]);
});

test("a 409 to the creation request is a refusal that kept nothing, even for an empty file that reported unknown before it left", async () => {
  const effects: DestinationEffect[] = [];

  for (const bytes of [BYTES, new Uint8Array()]) {
    const { fake, porter } = createPorter({}, 1);

    fake.fail({ method: "POST", status: 409 });

    const outcome = await porter
      .storage("videos")
      .file("intro.mp4")
      .write(source.bytes(bytes), { mode: "create" }).result;

    effects.push(outcome.effect);
    expect(outcome).toMatchObject({
      status: "failed",
      error: { code: "ALREADY_EXISTS" },
    });
  }

  expect(effects).toEqual(["none", "none"]);
});

test("a lost answer to the last chunk that the browser resent and the server refused with 409 leaves the effect unknown, and create does not send again", async () => {
  const { fake, write } = createPorter();

  fake.fail({ method: "PATCH", status: null, received: 10, resent: true });

  expect(await write("create").result).toMatchObject({
    status: "failed",
    effect: "unknown",
    attempt: 1,
    error: { code: "UNAVAILABLE" },
  });
  expect(fake.server.get(FIRST)).toMatchObject({ offset: 10, length: 10 });
  expect(fake.requests).toEqual([`POST ${ENDPOINT}`, `PATCH ${FIRST} 0`]);
});

test("an upsert whose last answer was lost and resent finds the upload complete on its retry", async () => {
  const { fake, write } = createPorter();

  fake.fail({ method: "PATCH", status: null, received: 10, resent: true });

  expect(await write("upsert").result).toMatchObject({
    status: "succeeded",
    attempt: 2,
  });
  expect(fake.requests).toEqual([
    `POST ${ENDPOINT}`,
    `PATCH ${FIRST} 0`,
    `HEAD ${FIRST}`,
  ]);
});

test("an empty file may exist once its creation request left, so a lost answer is unknown", async () => {
  const { fake, porter } = createPorter();

  fake.fail({ method: "POST", status: null });

  expect(
    await porter
      .storage("videos")
      .file("empty.txt")
      .write(source.bytes(new Uint8Array()), { mode: "create" }).result,
  ).toMatchObject({
    status: "failed",
    effect: "unknown",
    error: { code: "NETWORK" },
  });
});

test("constructing the storage and a session calls the SDK and the callbacks nothing", () => {
  const fake = createFakeTus();
  let called = 0;

  const count = () => {
    called += 1;

    return {};
  };

  tus({
    sdk: fake.sdk,
    endpoint: ENDPOINT,
    modes: ["upsert"],
    metadata: count,
    headers: count,
  }).operations.write.createSession(createRequest());

  expect(fake.calls).toEqual([]);
  expect(called).toBe(0);
});

test("a write that a subscriber cancels as its last chunk is about to leave sends no chunk", async () => {
  const { fake, write } = createPorter();
  const transfer = write();

  transfer.state.subscribe(() => {
    if (transfer.state.get().effect === "unknown") {
      transfer.cancel();
    }
  });

  expect(await transfer.result).toMatchObject({ status: "cancelled" });
  await fake.settled();
  expect(fake.requests).toEqual([`POST ${ENDPOINT}`]);
});

test("a server that keeps nothing of a chunk is sent it once per attempt, and not for ever", async () => {
  const { fake, write } = createPorter({ chunkSize: 4 });

  fake.keep(0);

  expect(await write("create").result).toMatchObject({
    status: "failed",
    effect: "none",
    attempt: 3,
    error: { code: "UNAVAILABLE" },
  });
  expect(
    fake.requests.filter((request) => request.startsWith("PATCH")),
  ).toHaveLength(3);
});

test("a server that keeps a part of each chunk is sent the rest", async () => {
  const { fake, write } = createPorter({ chunkSize: 4 });

  fake.keep(3);

  expect(await write("create").result).toMatchObject({ status: "succeeded" });
  expect(fake.server.get(FIRST)?.offset).toBe(10);
});
