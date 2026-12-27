import type { ConformanceReport } from "src/testing/types/ConformanceReport";
import type { HttpTransportFixture } from "src/testing/types/HttpTransportFixture";
import type { HttpTransportHarness } from "src/testing/types/HttpTransportHarness";
import type { ReceivedHttpRequest } from "src/testing/types/ReceivedHttpRequest";
import type { HttpContext } from "src/types/HttpContext";
import type { HttpRequest } from "src/types/HttpRequest";
import type { SourceKind } from "src/types/SourceKind";
import { freezeList } from "src/utils/common/freezeList";
import { createSystemClock } from "src/utils/internal/clock/createSystemClock";
import { PorterError } from "src/utils/PorterError";

type Check = {
  name: string;
  run: (
    fixture: HttpTransportFixture<SourceKind>,
    url: string,
  ) => Promise<void>;
};

const assert: (condition: boolean, message: string) => asserts condition = (
  condition,
  message,
) => {
  if (!condition) {
    throw new Error(message);
  }
};

const BYTES = new TextEncoder().encode("Porter transport conformance");
const HINTS = Object.freeze({ name: "note.txt", contentType: "text/plain" });
/** The URL a fake answers when the harness names no server of its own. */
const DEFAULT_URL = "https://bucket.example/uploads/note.txt";

const isEqual = (left: Uint8Array, right: Uint8Array) =>
  left.length === right.length &&
  left.every((byte, index) => byte === right[index]);

const raw = (
  url: string,
  headers: Record<string, string> = {},
): HttpRequest => ({
  kind: "raw",
  method: "PUT",
  url,
  headers,
});

const send = (
  { transport, source }: HttpTransportFixture<SourceKind>,
  request: HttpRequest,
  context: Partial<Omit<HttpContext<SourceKind>, "source">> = {},
) =>
  transport.send(request, {
    source: source(BYTES, HINTS),
    range: null,
    contentType: HINTS.contentType,
    signal: new AbortController().signal,
    clock: createSystemClock(),
    progress: () => {},
    response: { maximum: 65_536 },
    ...context,
  });

const getOnlyRequest = async (fixture: HttpTransportFixture<SourceKind>) => {
  const received = await fixture.received();
  const [request, ...others] = received;

  assert(
    request !== undefined && others.length === 0,
    `The server received ${received.length} requests, not one.`,
  );

  return request;
};

const getRawBytes = ({ body }: ReceivedHttpRequest) => {
  assert(body.kind === "raw", "A raw request arrived as a form.");

  return body.bytes;
};

// How many timer turns a held request may take to reach the fake server.
const MAXIMUM_TURNS = 200;

// Waits until the request reached the server, so an abort lands while the
// platform holds it rather than before it left. A fake may read the body
// asynchronously, so each turn yields to timers, not only to promises.
const waitForRequest = async (fixture: HttpTransportFixture<SourceKind>) => {
  const clock = createSystemClock();

  for (let turn = 0; turn < MAXIMUM_TURNS; turn += 1) {
    if ((await fixture.received()).length > 0) {
      return;
    }

    await new Promise<void>((resolve) => {
      clock.setTimer(resolve, 0);
    });
  }

  throw new Error("The held request never reached the server.");
};

// How long an aborted request may take to fail, in milliseconds.
const ABORT_DEADLINE = 1_000;

const LATE = "LATE";

// The answer, or LATE when it did not settle in time.
const settleWithin = async <TValue>(answer: Promise<TValue>, delay: number) => {
  let cancel = () => {};

  const late = new Promise<typeof LATE>((resolve) => {
    cancel = createSystemClock().setTimer(() => resolve(LATE), delay);
  });

  const settled = await Promise.race([answer, late]);

  cancel();

  return settled;
};

const getFailure = async <TValue>(answer: Promise<TValue>) => {
  try {
    await answer;
  } catch (error) {
    return error;
  }

  return null;
};

const CHECKS: Check[] = [
  {
    name: "constructing the transport calls the platform nothing",
    run: async (fixture) => {
      assert(
        fixture.calls() === 0,
        "The transport called its platform while being constructed.",
      );
    },
  },
  {
    name: "a raw request arrives with its method, URL, signed headers and the whole body",
    run: async (fixture, url) => {
      await send(fixture, raw(url, { "x-amz-meta-origin": "porter" }));

      const request = await getOnlyRequest(fixture);

      assert(request.method === "PUT", `The method was ${request.method}.`);
      assert(request.url === url, `The URL was ${request.url}.`);
      assert(
        request.headers["x-amz-meta-origin"] === "porter",
        "A signed header was not sent as signed.",
      );
      assert(
        isEqual(getRawBytes(request), BYTES),
        "The body differs from the source.",
      );
    },
  },
  {
    name: "the effective content type is sent unless a signed header names one",
    run: async (fixture, url) => {
      await send(fixture, raw(url));
      await send(fixture, raw(url, { "Content-Type": "application/x-signed" }));

      const [unsigned, signed] = await fixture.received();

      assert(
        unsigned?.headers["content-type"] === HINTS.contentType,
        "The effective content type was not sent.",
      );
      assert(
        signed?.headers["content-type"] === "application/x-signed",
        "A signed content type was replaced, which breaks its signature.",
      );
    },
  },
  {
    name: "a form request carries its fields, then the file part with its name and type",
    run: async (fixture, url) => {
      await send(fixture, {
        kind: "form",
        method: "POST",
        url,
        headers: {},
        fields: { key: "uploads/note.txt", policy: "signed" },
        file: { field: "file", name: HINTS.name },
      });

      const { body } = await getOnlyRequest(fixture);

      assert(body.kind === "form", "A form request arrived raw.");
      assert(
        body.fields["key"] === "uploads/note.txt" &&
          body.fields["policy"] === "signed",
        "A signed form field was not sent.",
      );
      assert(
        body.file.field === "file" && body.file.name === HINTS.name,
        "The file part lost its field or its name.",
      );
      assert(
        body.file.type === HINTS.contentType,
        "The file part was not sent with the effective content type.",
      );
      assert(
        isEqual(body.file.bytes, BYTES),
        "The file part differs from the source.",
      );
    },
  },
  {
    name: "a range sends exactly its slice of the source",
    run: async (fixture, url) => {
      await send(fixture, raw(url), { range: { offset: 7, length: 9 } });

      assert(
        isEqual(getRawBytes(await getOnlyRequest(fixture)), BYTES.slice(7, 16)),
        "The body is not the requested slice.",
      );
    },
  },
  {
    name: "progress never goes back and never passes the body's size",
    run: async (fixture, url) => {
      const reports: { transferred: number; total: number | null }[] = [];

      // Judged after the send: a platform may swallow what a progress listener throws.
      await send(fixture, raw(url), {
        progress: (transferred, total) => {
          reports.push({ transferred, total });
        },
      });

      assert(
        reports.every(
          ({ transferred, total }, index) =>
            transferred <= (total ?? BYTES.length) &&
            transferred <= BYTES.length &&
            transferred >= (reports[index - 1]?.transferred ?? 0),
        ),
        `Progress went back or past the body: ${reports.map(({ transferred, total }) => `${transferred} of ${total}`).join(", ")}.`,
      );
    },
  },
  {
    name: "an answer carries its status, lowercase header names and at most the body it may keep",
    run: async (fixture, url) => {
      await fixture.answer({
        kind: "respond",
        status: 201,
        headers: { ETag: '"v1"', "X-Request-Id": "abc" },
        body: "0123456789",
      });

      const response = await send(fixture, raw(url), {
        response: { maximum: 4 },
      });

      assert(response.status === 201, `The status was ${response.status}.`);
      assert(
        response.headers["etag"] === '"v1"' &&
          response.headers["x-request-id"] === "abc",
        "Response header names are not lowercase.",
      );
      assert(
        response.body === "0123",
        `The body was not cut to its maximum: ${response.body}.`,
      );
    },
  },
  {
    name: "a refusal is an answer, never a failure",
    run: async (fixture, url) => {
      await fixture.answer({
        kind: "respond",
        status: 403,
        headers: {},
        body: "",
      });

      const response = await send(fixture, raw(url));

      assert(response.status === 403, `A refusal answered ${response.status}.`);
    },
  },
  {
    name: "a request that got no answer fails with NETWORK",
    run: async (fixture, url) => {
      await fixture.answer({ kind: "drop" });

      const failure = await getFailure(send(fixture, raw(url)));
      const sent = (await fixture.received()).length;

      assert(
        sent <= 1,
        `The platform sent a request whose connection dropped ${sent} times.`,
      );
      assert(
        failure instanceof PorterError && failure.code === "NETWORK",
        "A dropped connection did not fail with NETWORK.",
      );
    },
  },
  {
    name: "a request whose signal already aborted sends nothing",
    run: async (fixture, url) => {
      const controller = new AbortController();

      controller.abort();

      const failure = await getFailure(
        send(fixture, raw(url), { signal: controller.signal }),
      );

      assert(failure !== null, "An aborted request was answered.");
      assert(
        (await fixture.received()).length === 0,
        "An aborted request reached the server.",
      );
    },
  },
  {
    name: "aborting a request in flight fails it with CANCELLED",
    run: async (fixture, url) => {
      const controller = new AbortController();

      await fixture.answer({ kind: "hold" });

      const answer = getFailure(
        send(fixture, raw(url), { signal: controller.signal }),
      );

      await waitForRequest(fixture);
      controller.abort();

      const failure = await settleWithin(answer, ABORT_DEADLINE);

      assert(failure !== LATE, "An aborted request kept running.");
      assert(
        failure instanceof PorterError && failure.code === "CANCELLED",
        "An aborted request did not fail with CANCELLED.",
      );
    },
  },
];

/**
 * Runs the transport contract that the HTTP adapters rely on against one
 * transport and its fake server, with no test runner: every check gets a
 * fresh fixture, and the first failure throws.
 *
 * @example
 * ```ts
 * test("xhr passes the transport conformance suite", async () => {
 *   const { passed } = await testHttpTransport(harness);
 *
 *   expect(passed.length).toBeGreaterThan(0);
 * });
 * ```
 */
export const testHttpTransport = async <TSource extends SourceKind>(
  harness: HttpTransportHarness<TSource>,
): Promise<ConformanceReport> => {
  const passed: string[] = [];

  for (const check of CHECKS) {
    try {
      await check.run(harness.create(), harness.url ?? DEFAULT_URL);
    } catch (error) {
      throw new Error(`${harness.name} failed "${check.name}".`, {
        cause: error,
      });
    }

    passed.push(check.name);
  }

  // Every check applies to any transport.
  return Object.freeze({ passed: freezeList(passed), skipped: freezeList([]) });
};
