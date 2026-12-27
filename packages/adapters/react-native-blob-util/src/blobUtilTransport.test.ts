import { source } from "@priemskiyyy/porter";
import type { HttpContext, HttpRequest } from "@priemskiyyy/porter";
import { createTestClock } from "@priemskiyyy/porter/mock";
import { blobUtilTransport } from "src/blobUtilTransport";
import { createFakeBlobUtil } from "src/fakeBlobUtil.fixture";
import { expect, test } from "vitest";

const RAW: HttpRequest = {
  kind: "raw",
  method: "PUT",
  url: "https://uploads.example/cat.jpg",
  headers: { "x-signed": "1" },
};

const FORM: HttpRequest = {
  kind: "form",
  method: "POST",
  url: "https://uploads.example/",
  headers: {},
  fields: { key: "cat.jpg" },
  file: { field: "file", name: "cat.jpg" },
};

const createContext = (
  overrides: Partial<HttpContext<"uri">> = {},
): HttpContext<"uri"> => ({
  source: source.uri("file:///picker/cat.jpg"),
  range: null,
  contentType: "image/jpeg",
  clock: createTestClock(),
  signal: new AbortController().signal,
  progress: () => {},
  response: { maximum: 1_024 },
  ...overrides,
});

const createSeededFake = (
  ...options: Parameters<typeof createFakeBlobUtil>
) => {
  const fake = createFakeBlobUtil(...options);

  fake.seed("/picker/cat.jpg", new TextEncoder().encode("0123456789"));

  return fake;
};

test("a file URI is sent raw from its path with its signed headers and the effective type", async () => {
  const fake = createSeededFake({
    answer: () => ({ status: 200, headers: { ETag: "v1" }, body: "" }),
  });

  const answer = await blobUtilTransport({ sdk: fake.sdk }).send(
    RAW,
    createContext(),
  );

  expect(answer).toEqual({ status: 200, headers: { etag: "v1" }, body: "" });
  expect(fake.requests).toMatchObject([
    {
      method: "PUT",
      url: RAW.url,
      headers: { "x-signed": "1", "Content-Type": "image/jpeg" },
      body: "ReactNativeBlobUtil-file:///picker/cat.jpg",
    },
  ]);
  expect(new TextDecoder().decode(fake.requests[0]?.bytes)).toBe("0123456789");
  expect(fake.paths()).toEqual(["/picker/cat.jpg"]);
});

test("a content type the plan signed is never overridden", async () => {
  const fake = createSeededFake();

  await blobUtilTransport({ sdk: fake.sdk }).send(
    { ...RAW, headers: { "content-type": "application/octet-stream" } },
    createContext(),
  );

  expect(fake.requests[0]?.headers).toEqual({
    "content-type": "application/octet-stream",
  });
});

test("a form request sends the signed fields, then the file part with its name and type", async () => {
  const fake = createSeededFake();

  await blobUtilTransport({ sdk: fake.sdk }).send(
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

  expect(fake.requests[0]?.headers).toEqual({});
  expect(fake.requests[0]?.body).toEqual([
    { name: "key", data: "cat.jpg" },
    { name: "policy", data: "signed" },
    {
      name: "file",
      filename: "cat.jpg",
      type: "image/jpeg",
      data: "ReactNativeBlobUtil-file:///picker/cat.jpg",
    },
  ]);
});

test("a range is sliced into the cache folder, sent, and the slice removed", async () => {
  const fake = createSeededFake();

  await blobUtilTransport({ sdk: fake.sdk }).send(
    RAW,
    createContext({ range: { offset: 2, length: 3 } }),
  );

  expect(new TextDecoder().decode(fake.requests[0]?.bytes)).toBe("234");
  expect(fake.requests[0]?.body).toMatch(
    /^ReactNativeBlobUtil-file:\/\/\/caches\/porter-staging-i\.bin$/,
  );
  expect(fake.paths()).toEqual(["/picker/cat.jpg"]);
});

test("the slice is removed when its request fails", async () => {
  const fake = createSeededFake({ answer: () => "NETWORK" });

  await expect(
    blobUtilTransport({ sdk: fake.sdk }).send(
      RAW,
      createContext({ range: { offset: 0, length: 4 } }),
    ),
  ).rejects.toMatchObject({ code: "NETWORK" });
  expect(fake.paths()).toEqual(["/picker/cat.jpg"]);
});

test("a slice that cannot be removed never replaces the response of a request that succeeded", async () => {
  const fake = createSeededFake({
    answer: () => ({ status: 200, headers: {}, body: "stored" }),
  });

  const sdk = {
    ...fake.sdk,
    fs: {
      ...fake.sdk.fs,
      unlink: async () => {
        throw new Error("The file is locked.");
      },
    },
  };

  expect(
    await blobUtilTransport({ sdk }).send(
      RAW,
      createContext({ range: { offset: 0, length: 4 } }),
    ),
  ).toEqual({ status: 200, headers: {}, body: "stored" });
});

test("upload progress is forwarded as the SDK reports it", async () => {
  const reported: [number, number | null][] = [];

  const fake = createSeededFake({
    answer: (request) => {
      request.progress(4, 10);
      request.progress(10, 10);

      return { status: 200, headers: {}, body: "" };
    },
  });

  await blobUtilTransport({ sdk: fake.sdk }).send(
    RAW,
    createContext({ progress: (sent, total) => reported.push([sent, total]) }),
  );

  expect(reported).toEqual([
    [4, 10],
    [10, 10],
  ]);
});

test("the response body is kept up to its maximum", async () => {
  const fake = createSeededFake({
    answer: () => ({ status: 500, headers: {}, body: "a long error page" }),
  });

  expect(
    await blobUtilTransport({ sdk: fake.sdk }).send(
      RAW,
      createContext({ response: { maximum: 4 } }),
    ),
  ).toEqual({ status: 500, headers: {}, body: "a lo" });
});

test("no response fails with NETWORK", async () => {
  const fake = createSeededFake({ answer: () => "NETWORK" });

  await expect(
    blobUtilTransport({ sdk: fake.sdk }).send(RAW, createContext()),
  ).rejects.toMatchObject({ code: "NETWORK" });
});

test("aborting the signal cancels the request and fails with CANCELLED", async () => {
  const controller = new AbortController();

  const fake = createSeededFake({
    answer: () => {
      controller.abort();

      return "HOLD";
    },
  });

  await expect(
    blobUtilTransport({ sdk: fake.sdk }).send(
      RAW,
      createContext({ signal: controller.signal }),
    ),
  ).rejects.toMatchObject({ code: "CANCELLED" });
  expect(fake.requests[0]?.cancelled).toBe(true);
});

test("a signal aborted before sending creates no request and touches no file", async () => {
  const fake = createSeededFake();
  const controller = new AbortController();

  controller.abort();

  await expect(
    blobUtilTransport({ sdk: fake.sdk }).send(
      RAW,
      createContext({ signal: controller.signal }),
    ),
  ).rejects.toMatchObject({ code: "CANCELLED" });
  expect(fake.requests).toEqual([]);
  expect(fake.calls).toEqual([]);
});

test("a source path that holds no file is refused before any request, since the SDK would send an empty body", async () => {
  const fake = createSeededFake();
  const transport = blobUtilTransport({ sdk: fake.sdk });

  fake.folder("/picker/album");

  for (const uri of ["file:///picker/gone.jpg", "file:///picker/album"]) {
    await expect(
      transport.send(RAW, createContext({ source: source.uri(uri) })),
    ).rejects.toMatchObject({ code: "SOURCE_UNREADABLE" });
  }

  expect(fake.requests).toEqual([]);
});

test("constructing the transport calls nothing", () => {
  const fake = createFakeBlobUtil();

  blobUtilTransport({ sdk: fake.sdk });

  expect(fake.calls).toEqual([]);
});

const getFileUri = (path: string) =>
  `file://${path.split("/").map(encodeURIComponent).join("/")}`;

test("a raw file whose path iOS would read back changed is copied to a plain name and sent from the copy", async () => {
  for (const path of [
    "/picker/Chapter #1.mp4",
    "/picker/what?.mp4",
    "/picker/a%20b.mp4",
    "/picker/a b.mp4",
  ]) {
    const fake = createFakeBlobUtil();

    fake.seed(path, new TextEncoder().encode("0123456789"));

    await blobUtilTransport({ sdk: fake.sdk }).send(
      RAW,
      createContext({ source: source.uri(getFileUri(path)) }),
    );

    expect(new TextDecoder().decode(fake.requests[0]?.bytes), path).toBe(
      "0123456789",
    );
    expect(fake.requests[0]?.body, path).toMatch(
      /^ReactNativeBlobUtil-file:\/\/\/caches\/porter-staging-i\.bin$/,
    );
    expect(fake.paths(), path).toEqual([path]);
  }
});

test("a raw file with a plain path is sent from where it is, without a copy", async () => {
  const fake = createSeededFake();

  await blobUtilTransport({ sdk: fake.sdk }).send(RAW, createContext());

  expect(fake.calls.some((call) => call.startsWith("cp:"))).toBe(false);
});

test("a form part reads its file from the path it was given, since iOS does not re-parse that one", async () => {
  const fake = createFakeBlobUtil();

  fake.seed("/picker/Chapter #1.mp4", new TextEncoder().encode("0123456789"));

  await blobUtilTransport({ sdk: fake.sdk }).send(
    {
      kind: "form",
      method: "POST",
      url: "https://uploads.example/",
      headers: {},
      fields: {},
      file: { field: "file", name: "Chapter #1.mp4" },
    },
    createContext({ source: source.uri(getFileUri("/picker/Chapter #1.mp4")) }),
  );

  expect(new TextDecoder().decode(fake.requests[0]?.bytes)).toBe("0123456789");
  expect(fake.calls.some((call) => call.startsWith("cp:"))).toBe(false);
});

test("a content URI is copied natively to a plain name and sent from the copy, then the copy is removed", async () => {
  const fake = createFakeBlobUtil();

  fake.seed("content://media/42", new TextEncoder().encode("0123456789"));

  await blobUtilTransport({ sdk: fake.sdk }).send(
    RAW,
    createContext({ source: source.uri("content://media/42") }),
  );

  expect(fake.calls).toContain("cp:content://media/42");
  expect(new TextDecoder().decode(fake.requests[0]?.bytes)).toBe("0123456789");
  expect(fake.paths()).toEqual(["content://media/42"]);
});

test("a content URI that cannot be copied fails with SOURCE_UNREADABLE before any request", async () => {
  const fake = createFakeBlobUtil();

  await expect(
    blobUtilTransport({ sdk: fake.sdk }).send(
      RAW,
      createContext({ source: source.uri("content://media/gone") }),
    ),
  ).rejects.toMatchObject({ code: "SOURCE_UNREADABLE" });
  expect(fake.requests).toEqual([]);
});

test("an asset iOS cannot resolve is copied to nothing, which fails with SOURCE_UNREADABLE and never sends an empty body", async () => {
  const fake = createFakeBlobUtil();

  await expect(
    blobUtilTransport({ sdk: fake.sdk }).send(
      RAW,
      createContext({ source: source.uri("assets-library://asset/1") }),
    ),
  ).rejects.toMatchObject({ code: "SOURCE_UNREADABLE" });
  expect(fake.requests).toEqual([]);
});

test("a range the file cannot fill fails with SOURCE_UNREADABLE before any request and removes the short slice", async () => {
  const fake = createSeededFake();

  await expect(
    blobUtilTransport({ sdk: fake.sdk }).send(
      RAW,
      createContext({ range: { offset: 8, length: 5 } }),
    ),
  ).rejects.toMatchObject({ code: "SOURCE_UNREADABLE" });
  expect(fake.requests).toEqual([]);
  expect(fake.paths()).toEqual(["/picker/cat.jpg"]);
});

test("a range that ends exactly at the end of the file is sent whole", async () => {
  const fake = createSeededFake();

  await blobUtilTransport({ sdk: fake.sdk }).send(
    RAW,
    createContext({ range: { offset: 6, length: 4 } }),
  );

  expect(new TextDecoder().decode(fake.requests[0]?.bytes)).toBe("6789");
});

test("a URL that is not http or https is refused before any file is touched or request made", async () => {
  const fake = createSeededFake();
  const transport = blobUtilTransport({ sdk: fake.sdk });

  for (const url of [
    "file:///etc/hosts",
    "data:text/plain,x",
    "uploads.example/cat.jpg",
    "https://uploads.example/cat jpg",
    "",
  ]) {
    await expect(
      transport.send({ ...RAW, url }, createContext()),
    ).rejects.toMatchObject({ code: "UNSUPPORTED" });
  }

  expect(fake.requests).toEqual([]);
  expect(fake.calls).toEqual([]);
});

test("an http URL is sent", async () => {
  const fake = createSeededFake();

  await blobUtilTransport({ sdk: fake.sdk }).send(
    { ...RAW, url: "http://10.0.2.2:4512/cat.jpg" },
    createContext(),
  );

  expect(fake.requests.map((request) => request.url)).toEqual([
    "http://10.0.2.2:4512/cat.jpg",
  ]);
});

test("a form name that a part header would not carry is refused before any file is touched or request made", async () => {
  const fake = createSeededFake();
  const transport = blobUtilTransport({ sdk: fake.sdk });

  const form = (
    parts: Partial<Extract<HttpRequest, { kind: "form" }>>,
  ): HttpRequest => ({
    kind: "form",
    method: "POST",
    url: "https://uploads.example/",
    headers: {},
    fields: {},
    file: { field: "file", name: "cat.jpg" },
    ...parts,
  });

  for (const request of [
    form({ file: { field: "file", name: 'x"; filename="y' } }),
    form({ file: { field: "file", name: "x\r\nX-A: 1" } }),
    form({ file: { field: "file\n", name: "cat.jpg" } }),
    form({ file: { field: "file", name: "a\u0000b" } }),
    form({ fields: { 'k"': "v" } }),
    form({ fields: { "k\r\nX-A: 1": "v" } }),
  ]) {
    await expect(
      transport.send(request, createContext()),
    ).rejects.toMatchObject({ code: "PROVIDER" });
  }

  expect(fake.requests).toEqual([]);
  expect(fake.calls).toEqual([]);
});

test("a copy the full disk cannot make fails with PROVIDER before any request, while a content URI that cannot be copied is the source's", async () => {
  const fake = createFakeBlobUtil();
  const transport = blobUtilTransport({ sdk: fake.sdk });

  fake.seed("/picker/Chapter #1.mp4", new TextEncoder().encode("0123456789"));
  fake.seed("content://media/42", new TextEncoder().encode("0123456789"));
  fake.fill();

  await expect(
    transport.send(
      RAW,
      createContext({
        source: source.uri(getFileUri("/picker/Chapter #1.mp4")),
      }),
    ),
  ).rejects.toMatchObject({ code: "PROVIDER" });
  await expect(
    transport.send(
      RAW,
      createContext({ source: source.uri("content://media/42") }),
    ),
  ).rejects.toMatchObject({ code: "SOURCE_UNREADABLE" });
  expect(fake.requests).toEqual([]);
});

test.each<"rejects" | "copies nothing">(["rejects", "copies nothing"])(
  "a file that exists and cannot be opened is refused before any request, raw or in a form, since the SDK would send it empty, where a slice %s",
  async (slice) => {
    const fake = createFakeBlobUtil();

    fake.seedLocked(
      "/picker/cat.jpg",
      new TextEncoder().encode("0123456789"),
      slice,
    );

    for (const request of [RAW, FORM]) {
      await expect(
        blobUtilTransport({ sdk: fake.sdk }).send(request, createContext()),
      ).rejects.toMatchObject({ code: "SOURCE_UNREADABLE" });
    }

    expect(fake.requests).toEqual([]);
    expect(fake.paths()).toEqual(["/picker/cat.jpg"]);
  },
);

test("a file that is empty is sent empty", async () => {
  const fake = createFakeBlobUtil();

  fake.seed("/picker/cat.jpg", new Uint8Array());

  expect(
    await blobUtilTransport({ sdk: fake.sdk }).send(RAW, createContext()),
  ).toMatchObject({ status: 200 });
  expect(fake.requests).toHaveLength(1);
});

test("a form's content URI that cannot be read is refused before any request, since the SDK would send the part empty", async () => {
  const fake = createFakeBlobUtil();

  await expect(
    blobUtilTransport({ sdk: fake.sdk }).send(
      FORM,
      createContext({ source: source.uri("content://media/gone") }),
    ),
  ).rejects.toMatchObject({ code: "SOURCE_UNREADABLE" });
  expect(fake.requests).toEqual([]);
});

test.each<"rejects" | "copies nothing">(["rejects", "copies nothing"])(
  "a device with no room for one byte still sends a file that can be read, raw or in a form, where a slice %s",
  async (slice) => {
    const fake = createFakeBlobUtil();

    fake.seed("/picker/cat.jpg", new TextEncoder().encode("0123456789"));
    fake.seed("content://media/42", new TextEncoder().encode("0123456789"));
    fake.fill(slice);

    for (const [request, uri] of [
      [RAW, "/picker/cat.jpg"],
      [FORM, "/picker/cat.jpg"],
      [FORM, "content://media/42"],
    ] satisfies [HttpRequest, string][]) {
      expect(
        await blobUtilTransport({ sdk: fake.sdk }).send(
          request,
          createContext({ source: source.uri(uri) }),
        ),
      ).toMatchObject({ status: 200 });
    }

    expect(
      fake.requests.map(({ bytes }) => new TextDecoder().decode(bytes)),
    ).toEqual(["0123456789", "0123456789", "0123456789"]);
    expect(fake.paths()).toEqual(["/picker/cat.jpg", "content://media/42"]);
  },
);

test("a form's content URI of one byte is sent", async () => {
  const fake = createFakeBlobUtil();

  fake.seed("content://media/42", new Uint8Array([7]));
  await blobUtilTransport({ sdk: fake.sdk }).send(
    FORM,
    createContext({ source: source.uri("content://media/42") }),
  );

  expect(fake.requests[0]?.bytes).toEqual(new Uint8Array([7]));
});

test("a form's content URI is sent from where it is, without a copy of the file, which would need the room twice", async () => {
  const fake = createFakeBlobUtil();

  fake.seed("content://media/42", new TextEncoder().encode("0123456789"));
  await blobUtilTransport({ sdk: fake.sdk }).send(
    FORM,
    createContext({ source: source.uri("content://media/42") }),
  );

  expect(new TextDecoder().decode(fake.requests[0]?.bytes)).toBe("0123456789");
  expect(fake.paths()).toEqual(["content://media/42"]);
  expect(fake.calls.filter((call) => call.startsWith("cp:"))).toEqual([]);
});

test("a form's progress is the native count clamped to the file, which the framing would push past", async () => {
  const reports: [number, number | null][] = [];

  const fake = createSeededFake({
    answer: (request) => {
      request.progress(150, 310);
      request.progress(310, 310);

      return { status: 201, headers: {}, body: "" };
    },
  });

  fake.seed("/picker/cat.jpg", new Uint8Array(200));

  await blobUtilTransport({ sdk: fake.sdk }).send(
    FORM,
    createContext({
      progress: (sent, total) => {
        reports.push([sent, total]);
      },
    }),
  );

  expect(reports).toEqual([
    [150, 200],
    [200, 200],
  ]);
});

test("a form's progress for a content URI ends at the size its source states, and is the native count where it states none", async () => {
  const reports: [number, number | null][] = [];

  const fake = createFakeBlobUtil({
    answer: (request) => {
      request.progress(310, 310);

      return { status: 201, headers: {}, body: "" };
    },
  });

  fake.seed("content://media/42", new Uint8Array(200));

  for (const options of [{ size: 200 }, {}]) {
    await blobUtilTransport({ sdk: fake.sdk }).send(
      FORM,
      createContext({
        source: source.uri("content://media/42", options),
        progress: (sent, total) => {
          reports.push([sent, total]);
        },
      }),
    );
  }

  expect(reports).toEqual([
    [200, 200],
    [310, 310],
  ]);
});

test("an answer that comes before the SDK knows its headers is answered by its status, never NETWORK", async () => {
  const fake = createSeededFake({
    answer: () => ({ status: 201, headers: { ETag: "v1" }, body: "stored" }),
  });

  fake.answerEarly("iOS");

  expect(
    await blobUtilTransport({ sdk: fake.sdk }).send(RAW, createContext()),
  ).toEqual({ status: 201, headers: {}, body: "stored" });
});

test("an answer that comes before the SDK knows even its status is no answer", async () => {
  const fake = createSeededFake();

  fake.answerEarly("Android");

  await expect(
    blobUtilTransport({ sdk: fake.sdk }).send(RAW, createContext()),
  ).rejects.toMatchObject({ code: "NETWORK" });
});

test("a clock whose random reads its own state names the staged file", async () => {
  const fake = createSeededFake();

  const clock = {
    ...createTestClock(),
    seed: 0.5,
    random() {
      return this.seed;
    },
  };

  expect(
    await blobUtilTransport({ sdk: fake.sdk }).send(
      RAW,
      createContext({ clock }),
    ),
  ).toMatchObject({ status: 200 });
});
