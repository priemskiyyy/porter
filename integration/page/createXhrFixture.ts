import type { Source } from "@priemskiyyy/porter";
import { xhrTransport } from "@priemskiyyy/porter-xhr";

import { createEchoFixture } from "porter-integration/page/createEchoFixture";

type Hints = { name: string; contentType: string };

/**
 * The platform's XMLHttpRequest against the echo server, counting the
 * requests it creates, for the check that constructing it creates none.
 */
export const createXhrFixture = <TSource extends "bytes" | "blob">(
  getSource: (bytes: Uint8Array<ArrayBuffer>, hints: Hints) => Source<TSource>,
) => {
  let created = 0;

  return createEchoFixture<"bytes" | "blob">({
    transport: xhrTransport({
      create: () => {
        created += 1;

        return new XMLHttpRequest();
      },
    }),
    source: getSource,
    calls: () => created,
  });
};
