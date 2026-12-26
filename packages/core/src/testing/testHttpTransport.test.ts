import { testHttpTransport } from "src/testing/testHttpTransport";
import type { FakeHttpAnswer } from "src/testing/types/FakeHttpAnswer";
import type { HttpTransportFixture } from "src/testing/types/HttpTransportFixture";
import type { ReceivedHttpRequest } from "src/testing/types/ReceivedHttpRequest";
import type { HttpTransport } from "src/types/HttpTransport";
import { PorterError } from "src/utils/PorterError";
import { source } from "src/utils/source";
import { expect, test } from "vitest";

const lowercase = (headers: Record<string, string>) =>
  Object.fromEntries(
    Object.entries(headers).map(([name, value]) => [name.toLowerCase(), value]),
  );

const waitForAbort = (signal: AbortSignal) =>
  new Promise<never>((_resolve, reject) => {
    signal.addEventListener("abort", () =>
      reject(new PorterError({ code: "CANCELLED" })),
    );
  });

// The contract in its plainest form: an in-memory transport for bytes, with
// switches that each break one obligation so the suite is seen to catch it.
const createReferenceFixture = ({
  keepsHeaderCase = false,
  resendsDropped = false,
  count = (bytes) => ({ transferred: bytes, total: bytes }),
}: {
  keepsHeaderCase?: boolean;
  resendsDropped?: boolean;
  count?: (bytes: number) => { transferred: number; total: number | null };
} = {}): HttpTransportFixture<"bytes"> => {
  const received: ReceivedHttpRequest[] = [];
  const answers: FakeHttpAnswer[] = [];
  const swallowed: string[] = [];

  const transport: HttpTransport<"bytes"> = {
    sources: ["bytes"],
    send: async (request, context) => {
      const {
        source: body,
        range,
        contentType,
        signal,
        progress,
        response,
      } = context;

      if (signal.aborted) {
        throw new PorterError({ code: "CANCELLED" });
      }

      const bytes =
        range === null
          ? body.bytes
          : body.bytes.slice(range.offset, range.offset + range.length);

      const headers = lowercase(request.headers);

      if (request.kind === "raw") {
        received.push({
          method: request.method,
          url: request.url,
          headers: { "content-type": contentType ?? "", ...headers },
          body: { kind: "raw", bytes },
        });
      } else {
        received.push({
          method: request.method,
          url: request.url,
          headers,
          body: {
            kind: "form",
            fields: request.fields,
            file: { ...request.file, type: contentType, bytes },
          },
        });
      }

      // As an event listener of a browser does, which swallows what its callback throws.
      try {
        const { transferred, total } = count(bytes.length);

        progress(transferred, total);
      } catch (error) {
        swallowed.push(error instanceof Error ? error.message : "");
      }

      const answer = answers.shift() ?? {
        kind: "respond",
        status: 200,
        headers: {},
        body: "",
      };

      // As NSURLSession does on iOS, once the connection closes unanswered.
      if (answer.kind === "drop" && resendsDropped) {
        return transport.send(request, context);
      }

      if (answer.kind === "drop") {
        throw new PorterError({ code: "NETWORK" });
      }

      if (answer.kind === "hold") {
        return waitForAbort(signal);
      }

      return {
        status: answer.status,
        headers: keepsHeaderCase ? answer.headers : lowercase(answer.headers),
        body: answer.body.slice(0, response.maximum),
      };
    },
  };

  return {
    transport,
    source: (bytes, hints) => source.bytes(bytes, hints),
    answer: (answer) => {
      answers.push(answer);
    },
    received: () => [...received],
    calls: () => received.length,
  };
};

test("a transport that keeps the contract passes every check", async () => {
  const { passed } = await testHttpTransport({
    name: "reference",
    create: () => createReferenceFixture(),
  });

  expect(passed).toHaveLength(11);
});

test("a transport that passes response headers on as they came fails the check that needs them lowercase", async () => {
  await expect(
    testHttpTransport({
      name: "careless",
      create: () => createReferenceFixture({ keepsHeaderCase: true }),
    }),
  ).rejects.toThrow(
    'careless failed "an answer carries its status, lowercase header names and at most the body it may keep".',
  );
});

test("a transport whose platform resends a request after its connection dropped fails the check, naming the resend", async () => {
  const failure = testHttpTransport({
    name: "resending",
    create: () => createReferenceFixture({ resendsDropped: true }),
  });

  await expect(failure).rejects.toThrow(
    'resending failed "a request that got no answer fails with NETWORK".',
  );
  await expect(failure).rejects.toMatchObject({
    cause: {
      message: "The platform sent a request whose connection dropped 2 times.",
    },
  });
});

test.each([
  [
    "the body",
    (bytes: number) => ({ transferred: bytes * 2, total: bytes * 2 }),
  ],
  ["its own total", (bytes: number) => ({ transferred: bytes, total: 1 })],
  [
    "the body, without a total",
    (bytes: number) => ({ transferred: bytes * 2, total: null }),
  ],
])(
  "a transport that reports more than %s fails the check, also when its platform swallows what a listener throws",
  async (_what, count) => {
    await expect(
      testHttpTransport({
        name: "overcounting",
        create: () => createReferenceFixture({ count }),
      }),
    ).rejects.toThrow(
      'overcounting failed "progress never goes back and never passes the body\'s size".',
    );
  },
);
