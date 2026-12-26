import type { HttpTransport } from "src/types/HttpTransport";
import type { Source } from "src/types/Source";
import type { SourceKind } from "src/types/SourceKind";
import type { FakeHttpAnswer } from "src/testing/types/FakeHttpAnswer";
import type { ReceivedHttpRequest } from "src/testing/types/ReceivedHttpRequest";

/**
 * One transport over its own fake server, for one conformance check. The
 * fake answers each request as `answer` scripted it, a response of 200 with
 * no body by default, and records what arrived. A server in another process
 * answers `answer` and `received` asynchronously.
 *
 * @example
 * ```ts
 * const { transport, source, answer, received } = harness.create();
 * ```
 */
export type HttpTransportFixture<TSource extends SourceKind> = {
  transport: HttpTransport<TSource>;
  /** A source of these bytes, of a kind the transport sends, that the fake can read. */
  source: (
    bytes: Uint8Array<ArrayBuffer>,
    hints: { name: string; contentType: string },
  ) => Source<TSource>;
  /** Scripts the answer to the next request that has none scripted. */
  answer: (answer: FakeHttpAnswer) => void | Promise<void>;
  /** Every request the server received, in order. */
  received: () => ReceivedHttpRequest[] | Promise<ReceivedHttpRequest[]>;
  /** Calls the transport made to its platform so far. */
  calls: () => number;
};
