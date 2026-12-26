import { source } from "@priemskiyyy/porter";
import type { Source } from "@priemskiyyy/porter";
import { testHttpTransport } from "@priemskiyyy/porter/testing";
import type {
  FakeHttpAnswer,
  HttpTransportFixture,
  ReceivedHttpRequest,
} from "@priemskiyyy/porter/testing";
import { expect, test } from "vitest";

import { createFakeXhr } from "src/fakeXmlHttpRequest.fixture";
import type {
  FakeXhrAnswer,
  FakeXhrRequest,
} from "src/fakeXmlHttpRequest.fixture";
import { xhrTransport } from "src/xhrTransport";

type Hints = { name: string; contentType: string };

const getLowercaseHeaders = (headers: Record<string, string>) =>
  Object.fromEntries(
    Object.entries(headers).map(([name, value]) => [name.toLowerCase(), value]),
  );

const getFakeAnswer = (answer: FakeHttpAnswer | undefined): FakeXhrAnswer => {
  if (answer === undefined) {
    return { status: 200, headers: "", body: "" };
  }

  if (answer.kind === "drop") {
    return "NETWORK";
  }

  if (answer.kind === "hold") {
    return "HOLD";
  }

  return {
    status: answer.status,
    headers: Object.entries(answer.headers)
      .map(([name, value]) => `${name}: ${value}\r\n`)
      .join(""),
    body: answer.body,
  };
};

const getBytes = async (body: Blob | Uint8Array<ArrayBuffer> | null) =>
  new Uint8Array(await new Response(body).arrayBuffer());

type ReceivedForm = Extract<ReceivedHttpRequest["body"], { kind: "form" }>;

const getForm = async (form: FormData): Promise<ReceivedForm> => {
  const fields: Record<string, string> = {};

  let file: ReceivedForm["file"] = {
    field: "",
    name: "",
    type: null,
    bytes: new Uint8Array(),
  };

  for (const [field, value] of form) {
    if (typeof value === "string") {
      fields[field] = value;
      continue;
    }

    file = {
      field,
      name: value.name,
      type: value.type === "" ? null : value.type,
      bytes: await getBytes(value),
    };
  }

  return { kind: "form", fields, file };
};

const getReceived = async ({
  method,
  url,
  headers,
  body,
}: FakeXhrRequest): Promise<ReceivedHttpRequest> => ({
  method,
  url,
  headers: getLowercaseHeaders(headers),
  body:
    body instanceof FormData
      ? await getForm(body)
      : { kind: "raw", bytes: await getBytes(body) },
});

const createFixture = (
  getSource: (
    bytes: Uint8Array<ArrayBuffer>,
    hints: Hints,
  ) => Source<"bytes" | "blob">,
): HttpTransportFixture<"bytes" | "blob"> => {
  const answers: FakeHttpAnswer[] = [];
  const received: ReceivedHttpRequest[] = [];

  const fake = createFakeXhr({
    answer: async (request) => {
      received.push(await getReceived(request));

      return getFakeAnswer(answers.shift());
    },
  });

  let created = 0;

  return {
    transport: xhrTransport({
      create: () => {
        created += 1;

        return fake.create();
      },
    }),
    source: getSource,
    answer: (answer) => {
      answers.push(answer);
    },
    received: () => [...received],
    calls: () => created,
  };
};

test("xhr passes the transport conformance suite for bytes and for Blobs", async () => {
  for (const getSource of [
    (bytes: Uint8Array<ArrayBuffer>, hints: Hints) =>
      source.bytes(bytes, hints),
    (bytes: Uint8Array<ArrayBuffer>, hints: Hints) =>
      source.blob(new Blob([bytes], { type: hints.contentType }), hints),
  ]) {
    const { passed } = await testHttpTransport({
      name: "xhr",
      create: () => createFixture(getSource),
    });

    expect(passed).toHaveLength(11);
  }
});
