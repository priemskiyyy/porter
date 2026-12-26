import { source } from "@priemskiyyy/porter";
import { testHttpTransport } from "@priemskiyyy/porter/testing";

import { createXhrFixture } from "porter-integration/page/createXhrFixture";
import { runSuite } from "porter-integration/page/transfers";
import { ECHO_UPLOAD_URL } from "porter-integration/shared/endpoints";

/** The transport scenario: the real XMLHttpRequest of Chromium against the echo server. */
export const xhrScenarios = Object.freeze({
  conformance: async () => ({
    bytes: await runSuite(
      testHttpTransport({
        name: "xhr",
        url: ECHO_UPLOAD_URL,
        create: () =>
          createXhrFixture((bytes, hints) => source.bytes(bytes, hints)),
      }),
    ),
    blob: await runSuite(
      testHttpTransport({
        name: "xhr",
        url: ECHO_UPLOAD_URL,
        create: () =>
          createXhrFixture((bytes, hints) =>
            source.blob(new Blob([bytes], { type: hints.contentType }), hints),
          ),
      }),
    ),
  }),
});
