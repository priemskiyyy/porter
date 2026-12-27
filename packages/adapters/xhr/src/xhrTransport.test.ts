import { source } from "@priemskiyyy/porter";
import type { HttpContext, HttpRequest } from "@priemskiyyy/porter";
import { createTestClock } from "@priemskiyyy/porter/mock";
import { createFakeXhr } from "src/fakeXmlHttpRequest.fixture";
import { xhrTransport } from "src/xhrTransport";
import { expect, test, vi } from "vitest";

const RAW: HttpRequest = {
  kind: "raw",
  method: "PUT",
  url: "https://uploads.example/cat.jpg?signature=1",
  headers: { "x-amz-meta-album": "summer" },
};

const createContext = (
  overrides: Partial<HttpContext<"bytes" | "blob">> = {},
): HttpContext<"bytes" | "blob"> => ({
  source: source.bytes(new TextEncoder().encode("0123456789")),
  range: null,
  contentType: "image/jpeg",
  signal: new AbortController().signal,
  clock: createTestClock(),
  progress: () => {},
  response: { maximum: 1_024 },
  ...overrides,
});

/** Answers what should never have been sent, so a test fails instead of waiting. */
const createAnsweringXhr = () =>
  createFakeXhr({
    answer: async () => ({ status: 200, headers: "", body: "" }),
  });

test("a raw request carries its signed headers and the effective content type", async () => {
  const fake = createFakeXhr();
  const sending = xhrTransport(fake).send(RAW, createContext());
  const [request] = fake.requests;

  expect(request).toMatchObject({
    method: "PUT",
    url: RAW.url,
    headers: { "x-amz-meta-album": "summer", "Content-Type": "image/jpeg" },
  });

  request?.respond(200, 'ETag: "abc"\r\nX-Amz-Version-Id: 7\r\n');

  expect(await sending).toEqual({
    status: 200,
    headers: { etag: '"abc"', "x-amz-version-id": "7" },
    body: "",
  });
});

test("a content type the plan signed is never overridden", async () => {
  const fake = createFakeXhr();

  const sending = xhrTransport(fake).send(
    { ...RAW, headers: { "content-type": "application/octet-stream" } },
    createContext(),
  );

  expect(fake.requests[0]?.headers).toEqual({
    "content-type": "application/octet-stream",
  });
  fake.requests[0]?.respond(200, "");
  await sending;
});

test("a form request appends the signed fields, then the file with its name and type", async () => {
  const fake = createFakeXhr();

  const sending = xhrTransport(fake).send(
    {
      kind: "form",
      method: "POST",
      url: "https://uploads.example/",
      headers: {},
      fields: { key: "cat.jpg", policy: "signed" },
      file: { field: "file", name: "cat.jpg" },
    },
    createContext(),
  );

  const [request] = fake.requests;
  const body = request?.body;

  expect(body).toBeInstanceOf(FormData);
  expect(request?.headers).toEqual({});

  if (!(body instanceof FormData)) {
    return;
  }

  expect([...body.keys()]).toEqual(["key", "policy", "file"]);

  const file = body.get("file");

  expect(file instanceof File && [file.name, file.type, file.size]).toEqual([
    "cat.jpg",
    "image/jpeg",
    10,
  ]);
  request?.respond(204, "");
  await sending;
});

test("a range sends only that slice of bytes or of a Blob", async () => {
  const fake = createFakeXhr();
  const transport = xhrTransport(fake);
  const range = { offset: 2, length: 3 };

  const fromBytes = transport.send(RAW, createContext({ range }));

  const fromBlob = transport.send(
    RAW,
    createContext({ range, source: source.blob(new Blob(["0123456789"])) }),
  );

  const [bytesRequest, blobRequest] = fake.requests;

  expect(bytesRequest?.body).toEqual(new TextEncoder().encode("234"));
  expect(
    blobRequest?.body instanceof Blob ? await blobRequest.body.text() : null,
  ).toBe("234");

  bytesRequest?.respond(200, "");
  blobRequest?.respond(200, "");
  await Promise.all([fromBytes, fromBlob]);
});

test("upload progress is forwarded, with no total when the length is not computable", async () => {
  const fake = createFakeXhr();
  const reported: [number, number | null][] = [];

  const sending = xhrTransport(fake).send(
    RAW,
    createContext({ progress: (sent, total) => reported.push([sent, total]) }),
  );

  fake.requests[0]?.reportProgress(4, 10);
  fake.requests[0]?.reportProgress(8, null);
  fake.requests[0]?.respond(200, "");
  await sending;

  expect(reported).toEqual([
    [4, 10],
    [8, null],
  ]);
});

test("the response body is kept up to its maximum", async () => {
  const fake = createFakeXhr();

  const sending = xhrTransport(fake).send(
    RAW,
    createContext({ response: { maximum: 4 } }),
  );

  fake.requests[0]?.respond(500, "", "a long error page");

  expect(await sending).toMatchObject({ status: 500, body: "a lo" });
});

test("no response fails with NETWORK", async () => {
  const fake = createFakeXhr();
  const sending = xhrTransport(fake).send(RAW, createContext());

  fake.requests[0]?.fail();

  await expect(sending).rejects.toMatchObject({ code: "NETWORK" });
});

test("aborting the signal aborts the request and fails with CANCELLED", async () => {
  const fake = createFakeXhr();
  const controller = new AbortController();

  const sending = xhrTransport(fake).send(
    RAW,
    createContext({ signal: controller.signal }),
  );

  controller.abort();

  await expect(sending).rejects.toMatchObject({ code: "CANCELLED" });
  expect(fake.requests[0]?.aborted).toBe(true);
});

test("a signal aborted before sending creates no request", async () => {
  const fake = createFakeXhr();
  const controller = new AbortController();

  controller.abort();

  await expect(
    xhrTransport(fake).send(RAW, createContext({ signal: controller.signal })),
  ).rejects.toMatchObject({
    code: "CANCELLED",
  });
  expect(fake.requests).toEqual([]);
});

test("a signed header value the browser cannot encode is refused UNSUPPORTED before any request", async () => {
  const fake = createFakeXhr();

  await expect(
    xhrTransport(fake).send(
      { ...RAW, headers: { "x-amz-meta-city": "東京" } },
      createContext(),
    ),
  ).rejects.toMatchObject({ code: "UNSUPPORTED" });
  expect(fake.requests).toEqual([]);
});

test("a signed header a browser cannot send is refused before any request", async () => {
  const fake = createAnsweringXhr();

  for (const header of [
    "Content-Length",
    "Host",
    "Sec-Fetch-Mode",
    "Proxy-Authorization",
    "Via",
  ]) {
    await expect(
      xhrTransport(fake).send(
        { ...RAW, headers: { [header]: "1" } },
        createContext(),
      ),
    ).rejects.toMatchObject({ code: "UNSUPPORTED" });
  }

  expect(fake.requests).toEqual([]);
});

test("a load event with status 0, which Firefox fires after repeated resets, fails with NETWORK", async () => {
  const fake = createFakeXhr();
  const sending = xhrTransport(fake).send(RAW, createContext());

  fake.requests[0]?.resetWithLoad();

  await expect(sending).rejects.toMatchObject({ code: "NETWORK" });
});

test("a response whose headers React Native reports as null resolves with none", async () => {
  const fake = createFakeXhr();
  const sending = xhrTransport(fake).send(RAW, createContext());

  fake.requests[0]?.respond(200, null);

  expect(await sending).toEqual({ status: 200, headers: {}, body: "" });
});

test("an empty body reports no upload progress, as browsers fire none", async () => {
  const reported: [number, number | null][] = [];

  const fake = createFakeXhr({
    answer: async () => ({ status: 200, headers: "", body: "" }),
  });

  await xhrTransport(fake).send(
    RAW,
    createContext({
      source: source.bytes(new Uint8Array()),
      progress: (sent, total) => reported.push([sent, total]),
    }),
  );

  expect(reported).toEqual([]);
});

test("a header name or value a browser throws on is refused UNSUPPORTED before any request", async () => {
  const fake = createAnsweringXhr();

  for (const headers of [
    { "x-amz-meta-album": "line\nbreak" },
    { "x-amz-meta-album": "nul\u0000byte" },
    { "x-amz-meta-album": "carriage\rreturn" },
    { "x amz": "1" },
    { "x-amz\r\nInjected": "1" },
    { "": "1" },
  ]) {
    await expect(
      xhrTransport(fake).send({ ...RAW, headers }, createContext()),
    ).rejects.toMatchObject({ code: "UNSUPPORTED" });
  }

  expect(fake.requests).toEqual([]);
});

test("a method override header is refused only for the methods Fetch forbids", async () => {
  const fake = createFakeXhr();

  for (const value of ["PATCH", "DELETE", "put"]) {
    const sending = xhrTransport(fake).send(
      { ...RAW, headers: { "X-HTTP-Method-Override": value } },
      createContext(),
    );

    fake.requests.at(-1)?.respond(200, "");
    await sending;
  }

  expect(
    fake.requests.map(({ headers }) => headers["X-HTTP-Method-Override"]),
  ).toEqual(["PATCH", "DELETE", "put"]);

  const answering = createAnsweringXhr();

  for (const header of [
    "X-HTTP-Method",
    "x-http-method-override",
    "X-Method-Override",
  ]) {
    for (const value of ["TRACE", "connect", "PATCH, Track"]) {
      await expect(
        xhrTransport(answering).send(
          { ...RAW, headers: { [header]: value } },
          createContext(),
        ),
      ).rejects.toMatchObject({ code: "UNSUPPORTED" });
    }
  }

  expect(answering.requests).toEqual([]);
});

test("React Native gets a default content type for a raw body that has none, because it never sends one without", async () => {
  vi.stubGlobal("navigator", { product: "ReactNative" });

  const fake = createFakeXhr({
    refuseUntypedBytes: true,
    answer: async () => ({ status: 200, headers: "", body: "" }),
  });

  expect(
    await xhrTransport(fake).send(RAW, createContext({ contentType: null })),
  ).toMatchObject({ status: 200 });
  expect(fake.requests[0]?.headers).toEqual({
    "x-amz-meta-album": "summer",
    "Content-Type": "application/octet-stream",
  });
  vi.unstubAllGlobals();
});

test("React Native keeps the effective type and a signed type over the default", async () => {
  vi.stubGlobal("navigator", { product: "ReactNative" });

  const fake = createFakeXhr({
    refuseUntypedBytes: true,
    answer: async () => ({ status: 200, headers: "", body: "" }),
  });

  const transport = xhrTransport(fake);

  await transport.send(RAW, createContext());
  await transport.send(
    { ...RAW, headers: { "content-type": "video/mp4" } },
    createContext({ contentType: null }),
  );

  expect(fake.requests.map(({ headers }) => headers)).toEqual([
    { "x-amz-meta-album": "summer", "Content-Type": "image/jpeg" },
    { "content-type": "video/mp4" },
  ]);
  vi.unstubAllGlobals();
});

test("a browser adds no content type of its own to a raw body that has none", async () => {
  const fake = createFakeXhr();

  const sending = xhrTransport(fake).send(
    RAW,
    createContext({ contentType: null }),
  );

  fake.requests[0]?.respond(200, "");
  await sending;

  expect(fake.requests[0]?.headers).toEqual({ "x-amz-meta-album": "summer" });
});

// React Native 0.86's FormData, as Libraries/Network/FormData.js has it: a
// part is sent from its `uri` or its string, so a Blob part goes out empty.
class ReactNativeFormData {
  parts: [string, string | Blob][] = [];

  append(key: string, value: string | Blob) {
    this.parts.push([key, value]);
  }

  getParts() {
    return this.parts;
  }
}

test("a form in React Native, whose FormData sends a Blob's part empty, is refused UNSUPPORTED before any request", async () => {
  const fake = createAnsweringXhr();

  vi.stubGlobal("FormData", ReactNativeFormData);

  for (const body of [
    source.bytes(new TextEncoder().encode("0123456789")),
    source.blob(new Blob(["0123456789"])),
  ]) {
    await expect(
      xhrTransport(fake).send(
        {
          kind: "form",
          method: "POST",
          url: "https://uploads.example/",
          headers: {},
          fields: { key: "cat.jpg" },
          file: { field: "file", name: "cat.jpg" },
        },
        createContext({ source: body }),
      ),
    ).rejects.toMatchObject({
      code: "UNSUPPORTED",
      message:
        "React Native's FormData sends a file part built in JavaScript empty: send the body raw, or use expoTransport.",
    });
  }

  expect(fake.requests).toEqual([]);
  vi.unstubAllGlobals();
});

test("a platform without XMLHttpRequest, such as a service worker, is refused UNSUPPORTED, since nothing was sent", async () => {
  await expect(xhrTransport().send(RAW, createContext())).rejects.toMatchObject(
    { code: "UNSUPPORTED" },
  );
});

test("a create option that throws is refused UNSUPPORTED, with its error as the cause", async () => {
  const cause = new Error("No request could be made.");

  await expect(
    xhrTransport({
      create: () => {
        throw cause;
      },
    }).send(RAW, createContext()),
  ).rejects.toMatchObject({ code: "UNSUPPORTED", cause });
});
