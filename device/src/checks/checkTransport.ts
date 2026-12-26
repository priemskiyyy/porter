import { source } from "@priemskiyyy/porter";
import { expoTransport } from "@priemskiyyy/porter-expo";
import { testHttpTransport } from "@priemskiyyy/porter/testing";
import type { HttpTransportFixture } from "@priemskiyyy/porter/testing";

import { createEchoFixture } from "porter-integration/page/createEchoFixture";
import { ECHO_UPLOAD_URL } from "porter-integration/shared/endpoints";
import { createCountingSdk } from "src/utils/createCountingSdk";
import { getCheckReport } from "src/utils/getCheckReport";
import { getFileSource } from "src/utils/getFileSource";

const checkWith = (
  kind: string,
  getSource: HttpTransportFixture<"uri" | "bytes">["source"],
) =>
  getCheckReport(`expoTransport with ${kind}`, () =>
    testHttpTransport({
      name: `expoTransport with ${kind}`,
      url: ECHO_UPLOAD_URL,
      create: () => {
        const counting = createCountingSdk();

        return createEchoFixture({
          transport: expoTransport({ sdk: counting.sdk }),
          source: getSource,
          calls: counting.calls,
        });
      },
    }),
  );

/**
 * The transport conformance suite on this device, sending to the echo server
 * on the Mac: Expo's native upload task with bytes and with file URIs. The
 * two runs share that server, so they run one after the other.
 */
export const checkTransport = async () => [
  await checkWith("bytes", (bytes, hints) => source.bytes(bytes, hints)),
  await checkWith("file URIs", getFileSource),
];
