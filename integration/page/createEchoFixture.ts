import type { HttpTransport, SourceKind } from "@priemskiyyy/porter";
import type { HttpTransportFixture } from "@priemskiyyy/porter/testing";
import { requestBackend } from "porter-integration/page/requestBackend";
import { EMPTY_SCHEMA, RECEIVED_SCHEMA } from "porter-integration/page/schemas";
import { ECHO_URL } from "porter-integration/shared/endpoints";

type EchoFixtureOptions<TSource extends SourceKind> = {
  transport: HttpTransport<TSource>;
  source: HttpTransportFixture<TSource>["source"];
  calls: () => number;
};

let previous: Promise<void> = Promise.resolve();

/**
 * One transport check's view of the echo server. Its reset runs first, and
 * every call, the transport's included, waits for it, so no check sees
 * another's requests or answers.
 */
export const createEchoFixture = <TSource extends SourceKind>({
  transport,
  source,
  calls,
}: EchoFixtureOptions<TSource>): HttpTransportFixture<TSource> => {
  // A check that sends nothing does not wait for its reset, which must not clear what the next one sent.
  const reset = previous.then(() =>
    requestBackend(
      `${ECHO_URL}/echo/reset`,
      { body: {}, signal: null },
      EMPTY_SCHEMA,
    ),
  );

  previous = reset.then(
    () => {},
    () => {},
  );

  return {
    transport: {
      sources: transport.sources,
      send: async (request, context) => {
        await reset;

        return transport.send(request, context);
      },
    },
    source,
    answer: async (answer) => {
      await reset;
      await requestBackend(
        `${ECHO_URL}/echo/answer`,
        { body: answer, signal: null },
        EMPTY_SCHEMA,
      );
    },
    received: async () => {
      await reset;

      return requestBackend(
        `${ECHO_URL}/echo/received`,
        { body: null, signal: null },
        RECEIVED_SCHEMA,
      );
    },
    calls,
  };
};
