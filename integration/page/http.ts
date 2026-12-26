import { http } from "@priemskiyyy/porter-http";
import { xhrTransport } from "@priemskiyyy/porter-xhr";

import { requestBackend } from "porter-integration/page/requestBackend";
import {
  FILE_METADATA_SCHEMA,
  PLAN_SCHEMA,
  SHARED_FILES_SCHEMA,
} from "porter-integration/page/schemas";
import {
  FIRST,
  NOTE,
  encode,
  summarize,
  writeOnce,
  writeTwice,
} from "porter-integration/page/transfers";
import { PORTS } from "porter-integration/shared/endpoints";

const UPLOADS = `http://127.0.0.1:${PORTS.uploads}`;

// The http storage over the example server: it signs a PUT per attempt and
// confirms the stored version by its ETag. `etags` hears every ETag the
// server answered an upload with.
const createHttpStorage = (namespace: string, etags: string[]) =>
  http({
    transport: xhrTransport(),
    modes: ["create", "upsert"],
    prepare: (intent, { signal }) =>
      requestBackend(
        `${UPLOADS}/uploads/sign`,
        { body: { ...intent, key: `${namespace}/${intent.key}` }, signal },
        PLAN_SCHEMA,
      ),
    complete: ({ intent, response }, { signal }) => {
      const etag = response.headers["etag"] ?? "";

      etags.push(etag);

      return requestBackend(
        `${UPLOADS}/uploads/confirm`,
        { body: { key: `${namespace}/${intent.key}`, etag }, signal },
        FILE_METADATA_SCHEMA,
      );
    },
  });

// What the example server lists as confirmed under a key.
const getListed = async (key: string) => {
  const files = await requestBackend(
    `${UPLOADS}/files`,
    { body: null, signal: null },
    SHARED_FILES_SCHEMA,
  );

  return files.filter((file) => file.key === key);
};

/** The http scenarios, against `examples/server`'s `createUploadServer` through `xhrTransport`. */
export const httpScenarios = Object.freeze({
  confirmed: async () => {
    const namespace = crypto.randomUUID();
    const storage = createHttpStorage(namespace, []);

    const { outcome } = await writeOnce(storage, encode(FIRST), {
      mode: "create",
    });

    return {
      outcome: summarize(outcome),
      metadata: outcome.status === "succeeded" ? outcome.result.metadata : null,
      listed: await getListed(`${namespace}/${NOTE}`),
    };
  },
  createTwice: async () => {
    const namespace = crypto.randomUUID();
    const key = `${namespace}/${NOTE}`;
    const etags: string[] = [];

    const outcomes = await writeTwice(
      createHttpStorage(namespace, etags),
      "create",
    );

    // The server confirms only the version it stores, so the first ETag
    // still confirming means the refused create left the first bytes.
    const reconfirmed = await requestBackend(
      `${UPLOADS}/uploads/confirm`,
      { body: { key, etag: etags[0] ?? "" }, signal: null },
      FILE_METADATA_SCHEMA,
    );

    return {
      ...outcomes,
      etags: etags.length,
      reconfirmed: reconfirmed.size,
      listed: await getListed(key),
    };
  },
});
