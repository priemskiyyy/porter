import { source } from "@priemskiyyy/porter";
import { testStorageAdapter } from "@priemskiyyy/porter/testing";
import { s3 } from "@priemskiyyy/porter-s3";
import { xhrTransport } from "@priemskiyyy/porter-xhr";
import type { ZodType } from "zod";

import {
  createReadOperations,
  readStored,
  requestBackend,
} from "porter-integration/page/requestBackend";
import {
  EMPTY_SCHEMA,
  FILE_METADATA_SCHEMA,
  PLAN_SCHEMA,
  UPLOAD_ID_SCHEMA,
} from "porter-integration/page/schemas";
import {
  FIRST,
  NOTE,
  createRandomBytes,
  decode,
  encode,
  getSha256,
  runSuite,
  summarize,
  writeOnce,
  writeTwice,
} from "porter-integration/page/transfers";
import { PORTS } from "porter-integration/shared/endpoints";

const ROUTE = `http://127.0.0.1:${PORTS.backend}/s3`;

/** S3's smallest part but the last, and the size from which a write goes up in parts. */
const PART_SIZE = 5_242_880;

/** Twelve MiB: two whole parts and a smaller last one. */
const MULTIPART_SIZE = 12_582_912;

// An S3 storage whose keys live under `namespace` in the bucket, with the
// stat and read the backend answers. `calls` counts every request it makes.
const createS3Storage = (namespace: string, { confirm = false } = {}) => {
  let calls = 0;

  const count = () => {
    calls += 1;
  };

  const locate = (key: string) => `${namespace}/${key}`;

  const call = <TValue>(
    path: string,
    body: object,
    signal: AbortSignal | null,
    schema: ZodType<TValue>,
  ) => {
    count();

    return requestBackend(`${ROUTE}${path}`, { body, signal }, schema);
  };

  const base = s3({
    transport: xhrTransport({
      create: () => {
        count();

        return new XMLHttpRequest();
      },
    }),
    modes: ["create", "upsert"],
    sign: ({ key, mode, contentType }, { signal }) =>
      call(
        "/sign",
        { key: locate(key), mode, contentType },
        signal,
        PLAN_SCHEMA,
      ),
    multipart: {
      threshold: PART_SIZE,
      partSize: PART_SIZE,
      create: ({ key, contentType }, { signal }) =>
        call(
          "/multipart/create",
          { key: locate(key), contentType },
          signal,
          UPLOAD_ID_SCHEMA,
        ),
      signPart: ({ intent, uploadId, partNumber }, { signal }) =>
        call(
          "/multipart/sign-part",
          { key: locate(intent.key), uploadId, partNumber },
          signal,
          PLAN_SCHEMA,
        ),
      complete: ({ intent, uploadId, parts }, { signal }) =>
        call(
          "/multipart/complete",
          { key: locate(intent.key), mode: intent.mode, uploadId, parts },
          signal,
          FILE_METADATA_SCHEMA,
        ),
      abort: async ({ intent, uploadId }) => {
        await call(
          "/multipart/abort",
          { key: locate(intent.key), uploadId },
          null,
          EMPTY_SCHEMA,
        );
      },
    },
    complete: confirm
      ? ({ intent, response }, { signal }) =>
          call(
            "/complete",
            { key: locate(intent.key), etag: response.headers["etag"] ?? "" },
            signal,
            FILE_METADATA_SCHEMA,
          )
      : undefined,
  });

  const storage = {
    ...base,
    operations: {
      ...base.operations,
      ...createReadOperations(ROUTE, locate, count),
    },
  };

  return { storage, locate, calls: () => calls };
};

// What the bucket holds under a key: its size, its digest and its ETag,
// which names the parts that completed it.
const readBack = async (key: string) => {
  const response = await fetch(
    `${ROUTE}/object?key=${encodeURIComponent(key)}`,
  );

  const bytes = new Uint8Array(await response.arrayBuffer());

  return {
    size: bytes.length,
    sha256: await getSha256(bytes),
    etag: response.headers.get("etag"),
  };
};

/** The S3 scenarios, against versitygw through the backend and `xhrTransport`. */
export const s3Scenarios = Object.freeze({
  conformance: () => {
    let latest = createS3Storage(crypto.randomUUID());

    return runSuite(
      testStorageAdapter({
        name: "s3",
        create: () => {
          latest = createS3Storage(crypto.randomUUID());

          return latest.storage;
        },
        source: (bytes, hints) => source.bytes(bytes, hints),
        calls: () => latest.calls(),
      }),
    );
  },
  createTwice: async () => {
    const { storage, locate } = createS3Storage(crypto.randomUUID());
    const outcomes = await writeTwice(storage, "create");

    return {
      ...outcomes,
      stored: decode(await readStored(ROUTE, locate(NOTE))),
    };
  },
  upsertTwice: async () => {
    const { storage, locate } = createS3Storage(crypto.randomUUID());
    const outcomes = await writeTwice(storage, "upsert");

    return {
      ...outcomes,
      stored: decode(await readStored(ROUTE, locate(NOTE))),
    };
  },
  multipart: async () => {
    const { storage, locate } = createS3Storage(crypto.randomUUID());
    const bytes = createRandomBytes(MULTIPART_SIZE);

    const { outcome, progress } = await writeOnce(storage, bytes, {
      mode: "create",
      contentType: "application/octet-stream",
    });

    return {
      outcome: summarize(outcome),
      progress,
      sent: { size: bytes.length, sha256: await getSha256(bytes) },
      stored: await readBack(locate(NOTE)),
    };
  },
  multipartOverExisting: async () => {
    const { storage, locate } = createS3Storage(crypto.randomUUID());
    const first = await writeOnce(storage, encode(FIRST), { mode: "create" });

    const second = await writeOnce(storage, createRandomBytes(MULTIPART_SIZE), {
      mode: "create",
      contentType: "application/octet-stream",
    });

    return {
      first: summarize(first.outcome),
      second: summarize(second.outcome),
      stored: decode(await readStored(ROUTE, locate(NOTE))),
    };
  },
  confirmed: async () => {
    const { storage, locate } = createS3Storage(crypto.randomUUID(), {
      confirm: true,
    });

    const { outcome } = await writeOnce(storage, encode(FIRST), {
      mode: "create",
    });

    return {
      outcome: summarize(outcome),
      metadata: outcome.status === "succeeded" ? outcome.result.metadata : null,
      stored: decode(await readStored(ROUTE, locate(NOTE))),
    };
  },
});
