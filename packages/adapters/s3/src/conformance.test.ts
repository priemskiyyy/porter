import { PorterError, source } from "@priemskiyyy/porter";
import type {
  FileMetadata,
  HttpRequest,
  HttpResponse,
} from "@priemskiyyy/porter";
import { testStorageAdapter } from "@priemskiyyy/porter/testing";
import { createFakeTransport } from "src/fakeTransport.fixture";
import { s3 } from "src/s3";
import type { S3MultipartOptions } from "src/types/S3MultipartOptions";
import { expect, test } from "vitest";

type Script = Partial<Record<number, HttpResponse | "NETWORK">>;

const PUT: HttpRequest = {
  kind: "raw",
  method: "PUT",
  url: "https://bucket.example/",
  headers: {},
};

const REFUSED: HttpResponse = { status: 403, headers: {}, body: "" };

const MULTIPART: S3MultipartOptions<"upsert"> = {
  threshold: 0,
  create: async () => ({ uploadId: "upload-1" }),
  signPart: async () => ({ request: PUT }),
  complete: async ({ intent }) => ({
    size: intent.size,
    contentType: intent.contentType,
    modified: null,
    custom: intent.custom,
  }),
  abort: async () => {},
};

// A bucket of its own for each adapter, and a backend that knows what it completed.
const createMultipartStorage = (
  transport: ReturnType<typeof createFakeTransport>["transport"],
  complete: typeof MULTIPART.complete,
) => {
  const objects = new Map<string, FileMetadata>();

  const storage = s3({
    transport,
    modes: ["upsert"],
    sign: async () => ({ request: PUT }),
    multipart: {
      ...MULTIPART,
      complete: async (receipt, options) => {
        const metadata = await complete(receipt, options);

        objects.set(receipt.intent.key, metadata);

        return metadata;
      },
    },
  });

  return Object.freeze({
    ...storage,
    operations: {
      ...storage.operations,
      stat: async (key: string) => objects.get(key) ?? null,
    },
  });
};

// Write only, so the stat, read, remove and access checks do not apply.
const WRITE_ONLY_CHECKS = [
  "constructing the adapter calls the provider nothing",
  "a write succeeds with a committed effect and progress within its total",
  "a write the provider refuses ends with no effect",
  "a write whose answer was lost ends unknown, never none",
];

// The backend answers a stat as well, so what a stopped upload left behind is looked at.
const STAT_CHECKS = [
  "constructing the adapter calls the provider nothing",
  "a write succeeds with a committed effect and progress within its total",
  "a written file stats with its size and content type",
  "an empty file writes and reads back",
  "a key inside a scope nests there and never collides with a flat key",
  "upsert replaces an existing file",
  "a write cancelled once it began to transfer stored nothing unless it says so",
  "a write the provider refuses ends with no effect",
  "a write whose answer was lost ends unknown, never none",
  "a missing file stats as missing",
];

test("s3 passes the adapter conformance suite with single-request uploads", async () => {
  let latest = createFakeTransport();
  let script: Script = {};

  const { passed } = await testStorageAdapter({
    name: "s3",
    create: () => {
      script = {};
      latest = createFakeTransport(script);

      return s3({
        transport: latest.transport,
        modes: ["upsert"],
        sign: async () => ({ request: PUT }),
      });
    },
    source: (bytes, hints) => source.bytes(bytes, hints),
    calls: () => latest.sent.length,
    faults: {
      refuse: () => {
        script[1] = REFUSED;
      },
      // The fake takes the whole body and reports its progress before the connection drops.
      loseAnswer: () => {
        script[1] = "NETWORK";
      },
    },
  });

  expect(passed).toEqual(WRITE_ONLY_CHECKS);
});

test("s3 passes the adapter conformance suite with multipart uploads", async () => {
  let latest = createFakeTransport();
  let script: Script = {};
  let lost = false;

  const { passed } = await testStorageAdapter({
    name: "s3-multipart",
    create: () => {
      script = {};
      lost = false;
      latest = createFakeTransport(script);

      return createMultipartStorage(
        latest.transport,
        async (receipt, options) => {
          if (lost) {
            throw new PorterError({ code: "NETWORK" });
          }

          return MULTIPART.complete(receipt, options);
        },
      );
    },
    source: (bytes, hints) => source.bytes(bytes, hints),
    calls: () => latest.sent.length,
    faults: {
      // S3 refuses the only part, so no object is ever assembled.
      refuse: () => {
        script[1] = REFUSED;
      },
      // Only CompleteMultipartUpload creates the object: S3 assembled it, and the answer never reached the client.
      loseAnswer: () => {
        lost = true;
      },
    },
  });

  expect(passed).toEqual(STAT_CHECKS);
});
