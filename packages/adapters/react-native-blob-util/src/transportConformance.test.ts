import { source } from "@priemskiyyy/porter";
import { testHttpTransport } from "@priemskiyyy/porter/testing";
import type {
  FakeHttpAnswer,
  HttpTransportFixture,
  ReceivedHttpRequest,
} from "@priemskiyyy/porter/testing";
import { expect, test } from "vitest";

import { blobUtilTransport } from "src/blobUtilTransport";
import { createFakeBlobUtil } from "src/fakeBlobUtil.fixture";
import type { FakeRequest } from "src/fakeBlobUtil.fixture";

// Named unlike the request's file, as a picked file is.
const PICKED = "/picker/7F3A91C2.bin";

const getLowercaseHeaders = (headers: Record<string, string>) =>
  Object.fromEntries(
    Object.entries(headers).map(([name, value]) => [name.toLowerCase(), value]),
  );

const getAnswer = (answer: FakeHttpAnswer | undefined) => {
  if (answer === undefined) {
    return { status: 200, headers: {}, body: "" };
  }

  if (answer.kind === "drop") {
    return "NETWORK";
  }

  if (answer.kind === "hold") {
    return "HOLD";
  }

  return { status: answer.status, headers: answer.headers, body: answer.body };
};

type ReceivedForm = Extract<ReceivedHttpRequest["body"], { kind: "form" }>;

const getReceived = ({
  method,
  url,
  headers,
  body,
  bytes,
}: FakeRequest): ReceivedHttpRequest => {
  const request = { method, url, headers: getLowercaseHeaders(headers) };

  if (typeof body === "string") {
    return { ...request, body: { kind: "raw", bytes } };
  }

  const fields: Record<string, string> = {};

  let file: ReceivedForm["file"] = { field: "", name: "", type: null, bytes };

  for (const part of body) {
    if (part.filename === undefined) {
      fields[part.name] = part.data;
      continue;
    }

    file = {
      field: part.name,
      name: part.filename,
      type: part.type ?? null,
      bytes,
    };
  }

  return { ...request, body: { kind: "form", fields, file } };
};

const createFixture = (): HttpTransportFixture<"uri"> => {
  const answers: FakeHttpAnswer[] = [];
  const fake = createFakeBlobUtil({ answer: () => getAnswer(answers.shift()) });

  return {
    transport: blobUtilTransport({ sdk: fake.sdk }),
    source: (bytes, hints) => {
      fake.seed(PICKED, bytes);

      return source.uri(`file://${PICKED}`, hints);
    },
    answer: (answer) => {
      answers.push(answer);
    },
    received: () => fake.requests.map(getReceived),
    calls: () => fake.calls.length,
  };
};

test("blobUtilTransport passes the transport conformance suite", async () => {
  const { passed } = await testHttpTransport({
    name: "blobUtilTransport",
    create: createFixture,
  });

  expect(passed).toHaveLength(11);
});
