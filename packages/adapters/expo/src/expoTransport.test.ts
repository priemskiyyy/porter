import { source } from "@priemskiyyy/porter";
import type { HttpContext, HttpRequest } from "@priemskiyyy/porter";
import { createTestClock } from "@priemskiyyy/porter/mock";
import { expoTransport } from "src/expoTransport";
import { createFakeExpoFileSystem } from "src/fakeExpoFileSystem.fixture";
import { expect, test } from "vitest";

const RAW: HttpRequest = {
  kind: "raw",
  method: "PUT",
  url: "https://uploads.example/cat.jpg",
  headers: { "x-signed": "1" },
};

const createContext = (
  overrides: Partial<HttpContext<"uri" | "bytes">> = {},
): HttpContext<"uri" | "bytes"> => ({
  source: source.uri("file:///picker/cat.jpg"),
  range: null,
  contentType: "image/jpeg",
  clock: createTestClock(),
  signal: new AbortController().signal,
  progress: () => {},
  response: { maximum: 1_024 },
  ...overrides,
});

test("a file URI uploads raw from disk with its signed headers and the effective type", async () => {
  const fake = createFakeExpoFileSystem({
    upload: () => ({ status: 200, headers: { ETag: "v1" }, body: "" }),
  });

  fake.seed("file:///picker/cat.jpg", new TextEncoder().encode("jpeg"));

  const answer = await expoTransport({ sdk: fake.sdk }).send(
    RAW,
    createContext(),
  );

  expect(answer).toEqual({ status: 200, headers: { etag: "v1" }, body: "" });
  expect(fake.uploads).toHaveLength(1);
  expect(fake.uploads[0]?.options.signal).toBeInstanceOf(AbortSignal);
  expect(fake.uploads[0]).toMatchObject({
    url: RAW.url,
    options: {
      httpMethod: "PUT",
      uploadType: 0,
      headers: { "x-signed": "1", "Content-Type": "image/jpeg" },
    },
  });
  expect(fake.uris()).toEqual(["file:///picker/cat.jpg"]);
});

const FORM: HttpRequest = {
  kind: "form",
  method: "POST",
  url: "https://uploads.example/",
  headers: {},
  fields: { key: "summer.jpg" },
  file: { field: "file", name: "summer.jpg" },
};

test("a form upload names its file field, signed fields and part type", async () => {
  const fake = createFakeExpoFileSystem();

  fake.seed("file:///picker/cat.jpg", new TextEncoder().encode("jpeg"));

  await expoTransport({ sdk: fake.sdk }).send(FORM, createContext());

  expect(fake.uploads[0]?.options).toMatchObject({
    httpMethod: "POST",
    uploadType: 1,
    fieldName: "file",
    parameters: { key: "summer.jpg" },
    mimeType: "image/jpeg",
  });
});

test("a form's file is copied under the name the plan signed, since the SDK names the part after its file, and the copy removed", async () => {
  const fake = createFakeExpoFileSystem();

  fake.seed("file:///picker/cat.jpg", new TextEncoder().encode("jpeg"));

  await expoTransport({ sdk: fake.sdk }).send(FORM, createContext());

  const staged = fake.uploads[0]?.uri ?? "";
  const folder = staged.slice(0, staged.lastIndexOf("/"));

  expect(staged).toMatch(/^file:\/\/\/cache\/porter-staging\/i\/summer\.jpg$/);
  expect(new TextDecoder().decode(fake.uploads[0]?.bytes)).toBe("jpeg");
  expect(fake.calls.at(-1)).toBe(`delete:${folder}`);
  expect(fake.uris()).toEqual(["file:///picker/cat.jpg"]);
});

test("a form's content URI that cannot be read fails with SOURCE_UNREADABLE before any upload, leaving no copy", async () => {
  const fake = createFakeExpoFileSystem();

  // Only a file URI is checked up front; a content URI fails at its copy.
  await expect(
    expoTransport({ sdk: fake.sdk }).send(
      FORM,
      createContext({ source: source.uri("content://media/missing.jpg") }),
    ),
  ).rejects.toMatchObject({ code: "SOURCE_UNREADABLE" });
  expect(fake.uploads).toEqual([]);
  expect(fake.calls.at(-1)).toMatch(
    /^delete:file:\/\/\/cache\/porter-staging\/\w+$/,
  );
});

test("a file URI that holds no file fails with SOURCE_UNREADABLE before any upload, never NETWORK", async () => {
  const fake = createFakeExpoFileSystem();

  for (const range of [null, { offset: 0, length: 2 }]) {
    await expect(
      expoTransport({ sdk: fake.sdk }).send(RAW, createContext({ range })),
    ).rejects.toMatchObject({ code: "SOURCE_UNREADABLE" });
  }

  expect(fake.uploads).toEqual([]);
});

test("a signed file name that is a path is refused before anything is staged", async () => {
  const fake = createFakeExpoFileSystem();

  fake.seed("file:///picker/cat.jpg", new TextEncoder().encode("jpeg"));

  for (const name of ["../escape.jpg", "albums/cat.jpg", "..", ""]) {
    await expect(
      expoTransport({ sdk: fake.sdk }).send(
        { ...FORM, file: { field: "file", name } },
        createContext(),
      ),
    ).rejects.toMatchObject({ code: "PROVIDER" });
  }

  expect(fake.uploads).toEqual([]);
  expect(fake.calls.filter((call) => call.startsWith("mkdir:"))).toEqual([]);
});

test.each([57, 58])(
  "SDK %i: bytes, and one range of a file, are staged, uploaded and the staging removed",
  async (expo) => {
    const fake = createFakeExpoFileSystem({ expo });
    const transport = expoTransport({ sdk: fake.sdk });

    fake.seed("file:///picker/cat.jpg", new TextEncoder().encode("0123456789"));

    await transport.send(
      RAW,
      createContext({
        source: source.bytes(new TextEncoder().encode("bytes")),
      }),
    );
    await transport.send(
      RAW,
      createContext({ range: { offset: 2, length: 3 } }),
    );

    expect(
      fake.uploads.map((upload) => new TextDecoder().decode(upload.bytes)),
    ).toEqual(["bytes", "234"]);
    expect(fake.uris()).toEqual(["file:///picker/cat.jpg"]);
  },
);

test.each([57, 58])(
  "SDK %i: a form whose staging fails leaves no folder behind, uploads nothing and answers PROVIDER",
  async (expo) => {
    const fake = createFakeExpoFileSystem({ expo });

    fake.fill();

    await expect(
      expoTransport({ sdk: fake.sdk }).send(
        FORM,
        createContext({ source: source.bytes(new Uint8Array([1, 2, 3])) }),
      ),
    ).rejects.toMatchObject({ code: "PROVIDER" });
    expect(fake.uploads).toEqual([]);
    expect(
      fake
        .folders()
        .filter((uri) => uri.startsWith("file:///cache/porter-staging/")),
    ).toEqual([]);
  },
);

test.each([57, 58])(
  "SDK %i: a raw body whose staging fails uploads nothing and answers PROVIDER",
  async (expo) => {
    const fake = createFakeExpoFileSystem({ expo });

    fake.fill();

    await expect(
      expoTransport({ sdk: fake.sdk }).send(
        RAW,
        createContext({ source: source.bytes(new Uint8Array([1, 2, 3])) }),
      ),
    ).rejects.toMatchObject({ code: "PROVIDER" });
    expect(fake.uploads).toEqual([]);
    expect(fake.uris()).toEqual([]);
  },
);

test("the upload task's progress is forwarded as it reports it", async () => {
  const fake = createFakeExpoFileSystem();
  const reported: [number, number | null][] = [];

  fake.seed("file:///picker/cat.jpg", new TextEncoder().encode("jpeg"));
  await expoTransport({ sdk: fake.sdk }).send(
    RAW,
    createContext({ progress: (sent, total) => reported.push([sent, total]) }),
  );

  expect(reported).toEqual([[4, 4]]);
});

test("a lost connection fails with NETWORK, and an abort with CANCELLED", async () => {
  const fake = createFakeExpoFileSystem({ upload: () => "NETWORK" });
  const transport = expoTransport({ sdk: fake.sdk });
  const controller = new AbortController();

  fake.seed("file:///picker/cat.jpg", new TextEncoder().encode("jpeg"));

  await expect(transport.send(RAW, createContext())).rejects.toMatchObject({
    code: "NETWORK",
  });

  const sending = transport.send(
    RAW,
    createContext({ signal: controller.signal }),
  );

  controller.abort();

  await expect(sending).rejects.toMatchObject({ code: "CANCELLED" });
});

test("the response body is kept up to its maximum", async () => {
  const fake = createFakeExpoFileSystem({
    upload: () => ({ status: 500, headers: {}, body: "a long error page" }),
  });

  fake.seed("file:///picker/cat.jpg", new TextEncoder().encode("jpeg"));

  expect(
    await expoTransport({ sdk: fake.sdk }).send(
      RAW,
      createContext({ response: { maximum: 4 } }),
    ),
  ).toMatchObject({
    status: 500,
    body: "a lo",
  });
});

test("a form's progress is the native count clamped to the file, which the framing would push past", async () => {
  const fake = createFakeExpoFileSystem();
  const reported: [number, number | null][] = [];

  fake.seed("file:///picker/cat.jpg", new Uint8Array(1_000));
  await expoTransport({ sdk: fake.sdk }).send(
    FORM,
    createContext({ progress: (sent, total) => reported.push([sent, total]) }),
  );

  expect(reported).toEqual([
    [700, 1_000],
    [1_000, 1_000],
    [1_000, 1_000],
  ]);
});

test.each([57, 58])(
  "SDK %i: a range the file cannot fill fails with SOURCE_UNREADABLE before any upload and removes the short copy",
  async (expo) => {
    const fake = createFakeExpoFileSystem({ expo });
    const transport = expoTransport({ sdk: fake.sdk });

    fake.seed("file:///picker/cat.jpg", new TextEncoder().encode("0123456789"));

    for (const request of [RAW, FORM]) {
      await expect(
        transport.send(
          request,
          createContext({ range: { offset: 8, length: 5 } }),
        ),
      ).rejects.toMatchObject({ code: "SOURCE_UNREADABLE" });
    }

    expect(fake.uploads).toEqual([]);
    expect(fake.uris()).toEqual(["file:///picker/cat.jpg"]);
    expect(
      fake
        .folders()
        .filter((uri) => uri.startsWith("file:///cache/porter-staging/")),
    ).toEqual([]);
  },
);

test("a range that ends exactly at the end of the file is uploaded whole", async () => {
  const fake = createFakeExpoFileSystem();

  fake.seed("file:///picker/cat.jpg", new TextEncoder().encode("0123456789"));
  await expoTransport({ sdk: fake.sdk }).send(
    RAW,
    createContext({ range: { offset: 6, length: 4 } }),
  );

  expect(new TextDecoder().decode(fake.uploads[0]?.bytes)).toBe("6789");
});

test("a URI the SDK cannot make a file of fails with SOURCE_UNREADABLE before any upload, whole, ranged or in a form", async () => {
  const fake = createFakeExpoFileSystem();
  const transport = expoTransport({ sdk: fake.sdk });
  const uri = source.uri("ph://asset/1");

  const cases: [HttpRequest, HttpContext<"uri" | "bytes">["range"]][] = [
    [RAW, null],
    [RAW, { offset: 0, length: 2 }],
    [FORM, null],
    [FORM, { offset: 0, length: 2 }],
  ];

  for (const [request, range] of cases) {
    const sending = transport.send(
      request,
      createContext({ source: uri, range }),
    );

    await expect(sending).rejects.toMatchObject({ code: "SOURCE_UNREADABLE" });
    await expect(sending).rejects.toHaveProperty("cause");
  }

  expect(fake.uploads).toEqual([]);
});

test("a cache folder that cannot be made fails with PROVIDER before any upload", async () => {
  const fake = createFakeExpoFileSystem();
  const transport = expoTransport({ sdk: fake.sdk });

  fake.refuseFolders();

  for (const request of [RAW, FORM]) {
    await expect(
      transport.send(
        request,
        createContext({ source: source.bytes(new Uint8Array([1, 2, 3])) }),
      ),
    ).rejects.toMatchObject({ code: "PROVIDER" });
  }

  expect(fake.uploads).toEqual([]);
});

test("a form name a part header would not carry is refused before anything is staged", async () => {
  const fake = createFakeExpoFileSystem();

  fake.seed("file:///picker/cat.jpg", new TextEncoder().encode("jpeg"));

  for (const request of [
    { ...FORM, file: { field: "file", name: 'x"; filename="y.jpg' } },
    { ...FORM, file: { field: "file", name: "x\r\nX-A: 1.jpg" } },
    { ...FORM, file: { field: "file", name: "a\u0000b.jpg" } },
    { ...FORM, file: { field: "file\n", name: "cat.jpg" } },
    { ...FORM, file: { field: 'f"', name: "cat.jpg" } },
    { ...FORM, fields: { 'k"': "v" } },
    { ...FORM, fields: { "k\r\nX-A: 1": "v" } },
  ]) {
    await expect(
      expoTransport({ sdk: fake.sdk }).send(request, createContext()),
    ).rejects.toMatchObject({ code: "PROVIDER" });
  }

  expect(fake.uploads).toEqual([]);
  expect(fake.calls.filter((call) => call.startsWith("mkdir:"))).toEqual([]);
});

test("a file URI the SDK cannot parse fails with SOURCE_UNREADABLE before the existence check, never as a plain error", async () => {
  const fake = createFakeExpoFileSystem();

  class UnparsableFile extends fake.sdk.File {
    constructor(...uris: string[]) {
      if (uris.some((uri) => uri.includes("unparsable"))) {
        throw new Error("The URL is malformed.");
      }

      super(...uris);
    }
  }

  await expect(
    expoTransport({ sdk: { ...fake.sdk, File: UnparsableFile } }).send(
      RAW,
      createContext({ source: source.uri("file:///picker/unparsable.jpg") }),
    ),
  ).rejects.toMatchObject({ code: "SOURCE_UNREADABLE" });
  expect(fake.uploads).toEqual([]);
});

test.each([57, 58])(
  "SDK %i: bytes a nearly full Android disk cuts short are never uploaded, raw or in a form",
  async (expo) => {
    const fake = createFakeExpoFileSystem({ expo });

    fake.leave(4);

    for (const request of [RAW, FORM]) {
      await expect(
        expoTransport({ sdk: fake.sdk }).send(request, {
          ...createContext(),
          source: source.bytes(new TextEncoder().encode("the new text")),
        }),
      ).rejects.toMatchObject({ code: "PROVIDER" });
    }

    expect(fake.uploads).toEqual([]);
    expect(fake.uris()).toEqual([]);
  },
);

test("a form never sends the empty copy of a content URI that its provider serves as a pipe", async () => {
  const fake = createFakeExpoFileSystem();

  fake.seedPipe("content://drive/42", new TextEncoder().encode("a page"));

  await expect(
    expoTransport({ sdk: fake.sdk }).send(FORM, {
      ...createContext(),
      source: source.uri("content://drive/42"),
    }),
  ).rejects.toMatchObject({ code: "SOURCE_UNREADABLE" });
  expect(fake.uploads).toEqual([]);
  expect(fake.uris()).toEqual(["content://drive/42"]);
});

test("a form whose native copy fails on a full disk fails with PROVIDER, since the source was readable", async () => {
  const fake = createFakeExpoFileSystem();

  fake.seed("file:///picker/cat.jpg", new TextEncoder().encode("jpeg"));
  fake.fill();

  await expect(
    expoTransport({ sdk: fake.sdk }).send(FORM, createContext()),
  ).rejects.toMatchObject({ code: "PROVIDER" });
  expect(fake.uploads).toEqual([]);
  expect(fake.uris()).toEqual(["file:///picker/cat.jpg"]);
});

test("a clock whose random reads its own state names the staged file", async () => {
  const fake = createFakeExpoFileSystem({
    upload: () => ({ status: 200, headers: {}, body: "" }),
  });

  const clock = {
    ...createTestClock(),
    seed: 0.5,
    random() {
      return this.seed;
    },
  };

  expect(
    await expoTransport({ sdk: fake.sdk }).send(
      RAW,
      createContext({ source: source.bytes(new Uint8Array([1])), clock }),
    ),
  ).toMatchObject({ status: 200 });
});
