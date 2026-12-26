import { source } from "@priemskiyyy/porter";
import { testStorageAdapter } from "@priemskiyyy/porter/testing";
import { tus } from "@priemskiyyy/porter-tus";
import * as tusClient from "tus-js-client";

import {
  createReadOperations,
  readStored,
} from "porter-integration/page/requestBackend";
import {
  NOTE,
  createRandomBytes,
  getSha256,
  runSuite,
  summarize,
  writeOnce,
} from "porter-integration/page/transfers";
import { PORTS, SERVERS } from "porter-integration/shared/endpoints";

const ROUTE = `http://127.0.0.1:${PORTS.backend}/tus`;

/** Bytes per PATCH in the chunked scenario. */
const CHUNK_SIZE = 262_144;

/** About one MiB: four whole chunks and a smaller last one. */
const CHUNKED_SIZE = 1_060_000;

// A tus storage over tus-js-client's browser build whose uploads carry a key
// under `namespace`, with the stat and read the backend answers from tusd's
// pre-finish hook. `calls` counts every Upload and backend request it makes.
const createTusStorage = (namespace: string, chunkSize?: number) => {
  let calls = 0;

  const count = () => {
    calls += 1;
  };

  const locate = (key: string) => `${namespace}/${key}`;

  class CountedUpload extends tusClient.Upload {
    constructor(...options: ConstructorParameters<typeof tusClient.Upload>) {
      super(...options);
      count();
    }
  }

  const base = tus({
    sdk: { Upload: CountedUpload },
    endpoint: SERVERS.tus,
    modes: ["upsert"],
    metadata: ({ key, metadata }) => ({
      filename: key,
      key: locate(key),
      ...(metadata.contentType === null
        ? {}
        : { filetype: metadata.contentType }),
    }),
    chunkSize,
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

/** The tus scenarios, against tusd through tus-js-client's browser build. */
export const tusScenarios = Object.freeze({
  conformance: () => {
    let latest = createTusStorage(crypto.randomUUID());

    return runSuite(
      testStorageAdapter({
        name: "tus",
        create: () => {
          latest = createTusStorage(crypto.randomUUID());

          return latest.storage;
        },
        source: (bytes, hints) => source.bytes(bytes, hints),
        calls: () => latest.calls(),
      }),
    );
  },
  chunked: async () => {
    const { storage, locate } = createTusStorage(
      crypto.randomUUID(),
      CHUNK_SIZE,
    );

    const bytes = createRandomBytes(CHUNKED_SIZE);

    performance.clearResourceTimings();

    const { outcome, progress } = await writeOnce(storage, bytes, {
      mode: "upsert",
      contentType: "application/octet-stream",
    });

    // Resource timing lists every request the page made, preflights aside:
    // the creation POST goes to the endpoint, each PATCH to the upload.
    const patches = performance
      .getEntriesByType("resource")
      .filter(
        ({ name }) => name.startsWith(SERVERS.tus) && name !== SERVERS.tus,
      ).length;

    return {
      outcome: summarize(outcome),
      progress,
      patches,
      sent: await getSha256(bytes),
      stored: await getSha256(await readStored(ROUTE, locate(NOTE))),
    };
  },
});
