import { source } from "@priemskiyyy/porter";
import { testHttpTransport } from "@priemskiyyy/porter/testing";
import type {
  FakeHttpAnswer,
  HttpTransportFixture,
  ReceivedHttpRequest,
} from "@priemskiyyy/porter/testing";
import { expoTransport } from "src/expoTransport";
import { createFakeExpoFileSystem } from "src/fakeExpoFileSystem.fixture";
import type { FakeUpload } from "src/fakeExpoFileSystem.fixture";
import { expect, test } from "vitest";

// Named unlike the request's file, as a picked file is.
const PICKED = "file:///picker/7F3A91C2.bin";

const getLowercaseHeaders = (headers: Record<string, string>) =>
  Object.fromEntries(
    Object.entries(headers).map(([name, value]) => [name.toLowerCase(), value]),
  );

const getUploadAnswer = (answer: FakeHttpAnswer | undefined) => {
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

const getReceived = (
  { url, options, bytes, uri }: FakeUpload,
  multipart: number,
): ReceivedHttpRequest => {
  const request = {
    method: options.httpMethod ?? "POST",
    url,
    headers: getLowercaseHeaders(options.headers ?? {}),
  };

  if (options.uploadType !== multipart) {
    return { ...request, body: { kind: "raw", bytes } };
  }

  const name = uri.slice(uri.lastIndexOf("/") + 1);

  return {
    ...request,
    body: {
      kind: "form",
      fields: options.parameters ?? {},
      file: {
        field: options.fieldName ?? name,
        name,
        type: options.mimeType ?? null,
        bytes,
      },
    },
  };
};

const createFixture = (
  kind: "uri" | "bytes",
  expo: number,
): HttpTransportFixture<"uri" | "bytes"> => {
  const answers: FakeHttpAnswer[] = [];

  const fake = createFakeExpoFileSystem({
    expo,
    upload: () => getUploadAnswer(answers.shift()),
  });

  return {
    transport: expoTransport({ sdk: fake.sdk }),
    source: (bytes, hints) => {
      if (kind === "bytes") {
        return source.bytes(bytes, hints);
      }

      fake.seed(PICKED, bytes);

      return source.uri(PICKED, hints);
    },
    answer: (answer) => {
      answers.push(answer);
    },
    received: () =>
      fake.uploads.map((upload) =>
        getReceived(upload, fake.sdk.UploadType.MULTIPART),
      ),
    calls: () => fake.calls.length,
  };
};

test.each([57, 58])(
  "expoTransport on SDK %i passes the transport conformance suite for file URIs and for bytes",
  async (expo) => {
    const kinds: ("uri" | "bytes")[] = ["uri", "bytes"];

    for (const kind of kinds) {
      const { passed } = await testHttpTransport({
        name: `expoTransport (${kind})`,
        create: () => createFixture(kind, expo),
      });

      expect(passed).toHaveLength(11);
    }
  },
);
