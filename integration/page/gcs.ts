import { source } from "@priemskiyyy/porter";
import { testStorageAdapter } from "@priemskiyyy/porter/testing";
import { gcs } from "@priemskiyyy/porter-gcs";
import { xhrTransport } from "@priemskiyyy/porter-xhr";

import {
  createReadOperations,
  readStored,
  requestBackend,
} from "porter-integration/page/requestBackend";
import { SESSION_SCHEMA } from "porter-integration/page/schemas";
import {
  NOTE,
  createRandomBytes,
  decode,
  getSha256,
  runSuite,
  summarize,
  writeOnce,
  writeTwice,
} from "porter-integration/page/transfers";
import { PORTS } from "porter-integration/shared/endpoints";

const ROUTE = `http://127.0.0.1:${PORTS.backend}/gcs`;

/** Cloud Storage's smallest chunk but the last. */
const CHUNK_SIZE = 262_144;

/** About one MiB: four whole chunks and a smaller last one. */
const CHUNKED_SIZE = 1_060_000;

// A Cloud Storage storage whose objects live under `namespace`, with the stat
// and read the backend answers. `opened` counts the sessions the backend
// opened, and `calls` every request the storage made.
const createGcsStorage = (namespace: string, chunkSize?: number) => {
  let calls = 0;
  let opened = 0;

  const count = () => {
    calls += 1;
  };

  const locate = (key: string) => `${namespace}/${key}`;

  const base = gcs({
    transport: xhrTransport({
      create: () => {
        count();

        return new XMLHttpRequest();
      },
    }),
    modes: ["create", "upsert"],
    open: async (intent, { signal }) => {
      count();

      const session = await requestBackend(
        `${ROUTE}/open`,
        { body: { ...intent, key: locate(intent.key) }, signal },
        SESSION_SCHEMA,
      );

      opened += 1;

      return session;
    },
    chunkSize,
  });

  const storage = {
    ...base,
    operations: {
      ...base.operations,
      ...createReadOperations(ROUTE, locate, count),
    },
  };

  return { storage, locate, calls: () => calls, opened: () => opened };
};

/** The Cloud Storage scenarios, against fake-gcs-server through the backend and `xhrTransport`. */
export const gcsScenarios = Object.freeze({
  conformance: () => {
    let latest = createGcsStorage(crypto.randomUUID());

    return runSuite(
      testStorageAdapter({
        name: "gcs",
        create: () => {
          latest = createGcsStorage(crypto.randomUUID());

          return latest.storage;
        },
        source: (bytes, hints) => source.bytes(bytes, hints),
        calls: () => latest.calls(),
      }),
    );
  },
  chunked: async (attempts?: number) => {
    const { storage, locate } = createGcsStorage(
      crypto.randomUUID(),
      CHUNK_SIZE,
    );

    const bytes = createRandomBytes(CHUNKED_SIZE);

    const { outcome, progress } = await writeOnce(storage, bytes, {
      mode: "create",
      contentType: "application/octet-stream",
      attempts,
    });

    return {
      outcome: summarize(outcome),
      progress,
      sent: await getSha256(bytes),
      stored: await getSha256(await readStored(ROUTE, locate(NOTE))),
    };
  },
  createTwice: async () => {
    const { storage, locate, opened } = createGcsStorage(crypto.randomUUID());
    const outcomes = await writeTwice(storage, "create");

    return {
      ...outcomes,
      opened: opened(),
      stored: decode(await readStored(ROUTE, locate(NOTE))),
    };
  },
});
