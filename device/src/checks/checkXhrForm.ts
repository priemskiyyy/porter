import { PorterError } from "@priemskiyyy/porter";
import { createTestClock } from "@priemskiyyy/porter/mock";

import { createXhrFixture } from "porter-integration/page/createXhrFixture";
import { ECHO_UPLOAD_URL } from "porter-integration/shared/endpoints";
import type { CheckReport } from "src/types/CheckReport";
import { getBlobSource } from "src/utils/getBlobSource";
import { getCheckReport } from "src/utils/getCheckReport";

const SUITE = "xhrTransport in React Native";
const CHECK = "a form is refused UNSUPPORTED before any request";
const HINTS = { name: "note.txt", contentType: "text/plain" };

const fail = (reason: string) =>
  Object.assign(new Error(`${SUITE} failed "${CHECK}".`), {
    cause: new Error(reason),
  });

/**
 * React Native's FormData sends a file part built in JavaScript empty, so
 * xhrTransport refuses every form here. Only this runtime's FormData can show
 * that the refusal recognizes it.
 */
export const checkXhrForm = (): Promise<CheckReport> =>
  getCheckReport(SUITE, async () => {
    const fixture = createXhrFixture(getBlobSource);

    const failure = await fixture.transport
      .send(
        {
          kind: "form",
          method: "POST",
          url: ECHO_UPLOAD_URL,
          headers: {},
          fields: { key: "uploads/note.txt" },
          file: { field: "file", name: HINTS.name },
        },
        {
          source: getBlobSource(new TextEncoder().encode("Porter"), HINTS),
          range: null,
          contentType: HINTS.contentType,
          signal: new AbortController().signal,
          clock: createTestClock(),
          progress: () => {},
          response: { maximum: 65_536 },
        },
      )
      .then(
        () => null,
        (error: Error) => error,
      );

    if (!(failure instanceof PorterError && failure.code === "UNSUPPORTED")) {
      throw fail("A form was not refused UNSUPPORTED.");
    }

    if ((await fixture.received()).length > 0 || fixture.calls() > 0) {
      throw fail("A refused form reached the network.");
    }

    return { passed: [CHECK] };
  });
