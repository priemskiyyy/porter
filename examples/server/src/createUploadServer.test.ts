import { request as openRequest } from "node:http";
import type { IncomingMessage } from "node:http";
import { setTimeout as delay } from "node:timers/promises";
import { createUploadServer } from "src/createUploadServer";
import { expect, test } from "vitest";
import { z } from "zod";

const START = 1_760_000_000_000;

const signedPlan = z.object({
  request: z.object({
    url: z.string(),
    headers: z.record(z.string(), z.string()),
  }),
});

type Signed = z.infer<typeof signedPlan>["request"];

const listen = async (
  limits: {
    fileSize?: number;
    capacity?: number;
    grants?: number;
    files?: number;
  } = {},
  publicOrigin?: string,
) => {
  const clock = { at: START };

  const host = createUploadServer({
    now: () => clock.at,
    limits,
    publicOrigin,
  });

  await new Promise<void>((resolve, reject) => {
    host.server.once("error", reject);
    host.server.listen(0, "127.0.0.1", resolve);
  });

  const address = host.server.address();

  if (address === null || typeof address === "string") {
    throw new Error("Expected a TCP listener.");
  }

  return { ...host, clock, origin: `http://127.0.0.1:${address.port}` };
};

const post = (origin: string, path: string, body: object) =>
  fetch(`${origin}/uploads/${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

const intent = (
  key: string,
  mode: "create" | "upsert",
  size: number | null = 5,
  contentType = "text/plain",
) => ({ key, mode, size, contentType, custom: {} });

const sign = async (
  origin: string,
  key: string,
  mode: "create" | "upsert",
  size?: number | null,
  contentType?: string,
) => {
  const response = await post(
    origin,
    "sign",
    intent(key, mode, size, contentType),
  );

  return signedPlan.parse(await response.json()).request;
};

const put = (
  { url, headers }: Signed,
  body: string,
  sent: Record<string, string> = headers,
) => fetch(url, { method: "PUT", headers: sent, body });

const upload = async (
  origin: string,
  key: string,
  mode: "create" | "upsert",
  body: string,
) => {
  const response = await put(
    await sign(origin, key, mode, Buffer.byteLength(body)),
    body,
  );

  return { status: response.status, etag: response.headers.get("etag") };
};

const confirm = (origin: string, key: string, etag: string | null) =>
  post(origin, "confirm", { key, etag });

const readAnswer = async (response: Response) => ({
  status: response.status,
  body: await response.json(),
});

const listFiles = async (origin: string) =>
  readAnswer(await fetch(`${origin}/files`));

test("a signed upload is stored, confirmed with its metadata and listed", async () => {
  const host = await listen();

  try {
    const signed = await readAnswer(
      await post(
        host.origin,
        "sign",
        intent("albums/summer/cat.txt", "create"),
      ),
    );

    expect(signed).toEqual({
      status: 200,
      body: {
        request: {
          kind: "raw",
          method: "PUT",
          url: expect.stringMatching(
            new RegExp(
              `^${host.origin}/files/albums%2Fsummer%2Fcat\\.txt\\?grant=[0-9a-f-]{36}$`,
            ),
          ),
          headers: { "Content-Type": "text/plain", "If-None-Match": "*" },
        },
      },
    });

    const stored = await put(signedPlan.parse(signed.body).request, "hello");
    const etag = stored.headers.get("etag");

    expect({ status: stored.status, etag }).toEqual({
      status: 200,
      etag: expect.stringMatching(/^"[0-9a-f-]{36}"$/),
    });

    host.clock.at += 1_000;

    expect(
      await readAnswer(
        await confirm(host.origin, "albums/summer/cat.txt", etag),
      ),
    ).toEqual({
      status: 200,
      body: {
        size: 5,
        contentType: "text/plain",
        modified: { at: START },
        custom: {},
      },
    });
    expect(await listFiles(host.origin)).toEqual({
      status: 200,
      body: [
        {
          key: "albums/summer/cat.txt",
          name: "cat.txt",
          size: 5,
          contentType: "text/plain",
          confirmed: START + 1_000,
        },
      ],
    });
  } finally {
    await host.dispose();
  }
});

test("a create over an existing file is refused with 412 and the first version stays confirmable", async () => {
  const host = await listen();

  try {
    const first = await upload(host.origin, "notes.txt", "create", "first");

    expect(
      (await upload(host.origin, "notes.txt", "create", "second!")).status,
    ).toBe(412);
    expect(
      await readAnswer(await confirm(host.origin, "notes.txt", first.etag)),
    ).toMatchObject({ status: 200, body: { size: 5 } });
  } finally {
    await host.dispose();
  }
});

test("an upsert replaces the file, and confirming the replaced version is 409", async () => {
  const host = await listen();

  try {
    const first = await upload(host.origin, "notes.txt", "create", "first");
    const second = await upload(host.origin, "notes.txt", "upsert", "second!");

    expect(second.status).toBe(200);
    expect(second.etag).not.toBe(first.etag);
    expect((await confirm(host.origin, "notes.txt", first.etag)).status).toBe(
      409,
    );
    expect(
      await readAnswer(await confirm(host.origin, "notes.txt", second.etag)),
    ).toMatchObject({ status: 200, body: { size: 7 } });
  } finally {
    await host.dispose();
  }
});

test("a grant is spent by its first upload, and an unknown one is refused", async () => {
  const host = await listen();

  try {
    const signed = await sign(host.origin, "notes.txt", "upsert");
    const forged = { ...signed, url: signed.url.replace(/=.*$/, "=forged") };

    expect([
      (await put(signed, "hello")).status,
      (await put(signed, "hello")).status,
      (await put(forged, "hello")).status,
    ]).toEqual([200, 403, 403]);
  } finally {
    await host.dispose();
  }
});

test("a grant expires five minutes after it was signed", async () => {
  const host = await listen();

  try {
    const first = await sign(host.origin, "first.txt", "upsert");
    const second = await sign(host.origin, "second.txt", "upsert");

    host.clock.at += 299_999;
    expect((await put(first, "hello")).status).toBe(200);
    host.clock.at += 1;
    expect((await put(second, "hello")).status).toBe(403);
  } finally {
    await host.dispose();
  }
});

test("a grant uploads only the key and the mode it was signed for", async () => {
  const host = await listen();

  try {
    const elsewhere = await sign(host.origin, "mine.txt", "upsert");
    const created = await sign(host.origin, "mine.txt", "create");

    expect([
      (
        await put(
          { ...elsewhere, url: elsewhere.url.replace("mine", "theirs") },
          "hello",
        )
      ).status,
      (await put(created, "hello", { "Content-Type": "text/plain" })).status,
    ]).toEqual([403, 403]);
    expect((await listFiles(host.origin)).body).toEqual([]);
  } finally {
    await host.dispose();
  }
});

test("a declared size over the limit is refused with 413 before anything is signed", async () => {
  const host = await listen({ fileSize: 8 });

  try {
    expect(
      (await post(host.origin, "sign", intent("big.txt", "upsert", 9))).status,
    ).toBe(413);
    expect(
      (await post(host.origin, "sign", intent("big.txt", "upsert", 8))).status,
    ).toBe(200);
  } finally {
    await host.dispose();
  }
});

test("a body over the limit is answered 413 before it ends, and its connection closes unread", async () => {
  const host = await listen({ fileSize: 8 });

  try {
    const { url, headers } = await sign(host.origin, "big.txt", "upsert", null);
    const outgoing = openRequest(url, { method: "PUT", headers });

    const answered = new Promise<IncomingMessage>((resolve) => {
      outgoing.once("response", resolve);
    });

    const closed = new Promise<void>((resolve, reject) => {
      outgoing.once("close", resolve);
      outgoing.once("error", reject);
    });

    // The body never ends, so only the server can close this connection.
    outgoing.write("123456789");

    const answer = await answered;

    expect({
      status: answer.statusCode,
      connection: answer.headers.connection,
    }).toEqual({ status: 413, connection: "close" });
    await closed;
    expect((await listFiles(host.origin)).body).toEqual([]);
  } finally {
    await host.dispose();
  }
});

test("an upload that does not fit the room left is 507, and a replacement counts only its own bytes", async () => {
  const host = await listen({ fileSize: 8, capacity: 12 });

  try {
    expect([
      (await upload(host.origin, "a.txt", "upsert", "12345678")).status,
      (await upload(host.origin, "b.txt", "upsert", "12345678")).status,
      (await upload(host.origin, "a.txt", "upsert", "87654321")).status,
    ]).toEqual([200, 507, 200]);
  } finally {
    await host.dispose();
  }
});

test("a malformed body, an invalid key or an undecodable path is refused with 400", async () => {
  const host = await listen();

  try {
    const malformed = await fetch(`${host.origin}/uploads/sign`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{",
    });

    const keys = [
      "",
      "a".repeat(513),
      ".",
      "..",
      "a/./b",
      "a/../b",
      "a//b",
      "/a",
      "a/",
    ];

    const signed = await Promise.all(
      keys.map(
        async (key) =>
          (await post(host.origin, "sign", intent(key, "upsert"))).status,
      ),
    );

    expect({
      malformed: malformed.status,
      keys: signed,
      mode: (
        await post(host.origin, "sign", {
          ...intent("a", "upsert"),
          mode: "update",
        })
      ).status,
      confirmation: (await post(host.origin, "confirm", { key: "a" })).status,
      path: (await fetch(`${host.origin}/files/%E0%A4%A`, { method: "PUT" }))
        .status,
      longest: (
        await post(host.origin, "sign", intent("a".repeat(512), "upsert"))
      ).status,
    }).toEqual({
      malformed: 400,
      keys: keys.map(() => 400),
      mode: 400,
      confirmation: 400,
      path: 400,
      longest: 200,
    });
  } finally {
    await host.dispose();
  }
});

test("confirming a key that holds no file is 404", async () => {
  const host = await listen();

  try {
    expect((await confirm(host.origin, "missing.txt", '"v1"')).status).toBe(
      404,
    );
  } finally {
    await host.dispose();
  }
});

test("a preflight allows the upload's method and headers, and every answer exposes the ETag", async () => {
  const host = await listen();

  try {
    const preflight = await fetch(`${host.origin}/files/a.txt?grant=x`, {
      method: "OPTIONS",
      headers: {
        origin: "http://localhost:8081",
        "access-control-request-method": "PUT",
        "access-control-request-headers": "content-type, if-none-match",
      },
    });

    const listed = await fetch(`${host.origin}/files`, {
      headers: { origin: "http://localhost:8081" },
    });

    expect({
      status: preflight.status,
      origin: preflight.headers.get("access-control-allow-origin"),
      methods: preflight.headers.get("access-control-allow-methods"),
      headers: preflight.headers.get("access-control-allow-headers"),
      answer: {
        origin: listed.headers.get("access-control-allow-origin"),
        exposed: listed.headers.get("access-control-expose-headers"),
      },
    }).toEqual({
      status: 204,
      origin: "*",
      methods: "GET, POST, PUT, OPTIONS",
      headers: "content-type, if-none-match",
      answer: { origin: "*", exposed: "etag" },
    });
  } finally {
    await host.dispose();
  }
});

test("the inbox lists confirmed files newest first, and a repeated confirmation keeps its place", async () => {
  const host = await listen();

  try {
    const a = await upload(host.origin, "a.txt", "upsert", "hello");
    const b = await upload(host.origin, "b.txt", "upsert", "hello");

    await upload(host.origin, "c.txt", "upsert", "hello");
    expect((await listFiles(host.origin)).body).toEqual([]);
    host.clock.at += 1;
    await confirm(host.origin, "b.txt", b.etag);
    host.clock.at += 1;
    await confirm(host.origin, "a.txt", a.etag);
    host.clock.at += 1;
    await confirm(host.origin, "b.txt", b.etag);
    expect((await listFiles(host.origin)).body).toMatchObject([
      { key: "a.txt", confirmed: START + 2 },
      { key: "b.txt", confirmed: START + 1 },
    ]);
  } finally {
    await host.dispose();
  }
});

// The body never ends, so only the server can answer and close this connection.
const openUnfinishedPut = (
  { url, headers }: Signed,
  declared: number,
  written: string,
) => {
  const outgoing = openRequest(url, {
    method: "PUT",
    headers: { ...headers, "content-length": declared.toString() },
  });

  const answered = new Promise<IncomingMessage>((resolve) => {
    outgoing.once("response", resolve);
  });

  const closed = new Promise<void>((resolve) => {
    outgoing.once("close", resolve);
  });

  outgoing.once("error", () => {});
  outgoing.write(written);

  return { answered, closed };
};

test("an upload with a grant the server never signed is refused 403 before its body ends, and the connection closes", async () => {
  const host = await listen();

  try {
    const signed = await sign(host.origin, "notes.txt", "upsert", 5);

    const { answered, closed } = openUnfinishedPut(
      { ...signed, url: signed.url.replace(/=.*$/, "=forged") },
      5,
      "1",
    );

    const answer = await answered;

    expect({
      status: answer.statusCode,
      connection: answer.headers.connection,
    }).toEqual({ status: 403, connection: "close" });
    await closed;
  } finally {
    await host.dispose();
  }
});

test("a declared length over the limit is refused 413 before a byte of the body is read", async () => {
  const host = await listen({ fileSize: 8 });

  try {
    const signed = await sign(host.origin, "big.txt", "upsert", null);

    const outgoing = openRequest(signed.url, {
      method: "PUT",
      headers: { ...signed.headers, "content-length": "9" },
    });

    const answered = new Promise<IncomingMessage>((resolve) => {
      outgoing.once("response", resolve);
    });

    outgoing.once("error", () => {});
    outgoing.flushHeaders();

    // A server that waits for the body never answers, and nothing else would tell.
    const answer = await Promise.race([answered, delay(2_000, null)]);

    expect({
      status: answer?.statusCode,
      connection: answer?.headers.connection,
    }).toEqual({ status: 413, connection: "close" });
    expect((await listFiles(host.origin)).body).toEqual([]);
  } finally {
    await host.dispose();
  }
});

test("a grant binds the content type and the size the intent was signed with, and a mismatch is 403", async () => {
  const host = await listen();

  try {
    const wrongType = await sign(
      host.origin,
      "a.png",
      "upsert",
      3,
      "image/png",
    );

    const wrongLength = await sign(host.origin, "a.png", "upsert", 3);
    const wrongChunks = await sign(host.origin, "a.png", "upsert", 3);
    const right = await sign(host.origin, "a.png", "upsert", 3);

    const chunked = new Promise<number>((resolve, reject) => {
      const outgoing = openRequest(wrongChunks.url, {
        method: "PUT",
        headers: wrongChunks.headers,
      });

      outgoing.once("response", (answer) => {
        resolve(answer.statusCode ?? 0);
        answer.resume();
      });
      outgoing.once("error", reject);
      outgoing.write("hello");
      outgoing.end("!");
    });

    expect([
      (await put(wrongType, "abc", { "Content-Type": "text/html" })).status,
      (await put(wrongLength, "hello!")).status,
      await chunked,
      (await put(right, "abc")).status,
    ]).toEqual([403, 403, 403, 200]);
    expect(await listFiles(host.origin)).toEqual({ status: 200, body: [] });
  } finally {
    await host.dispose();
  }
});

const signWithHost = (origin: string, host: string) =>
  new Promise<string>((resolve, reject) => {
    const outgoing = openRequest(`${origin}/uploads/sign`, {
      method: "POST",
      headers: { host, "content-type": "application/json" },
    });

    outgoing.once("response", async (answer) => {
      const chunks: Buffer[] = [];

      for await (const chunk of answer) {
        chunks.push(Buffer.from(chunk));
      }

      resolve(
        signedPlan.parse(JSON.parse(Buffer.concat(chunks).toString("utf8")))
          .request.url,
      );
    });
    outgoing.once("error", reject);
    outgoing.end(JSON.stringify(intent("a.txt", "upsert")));
  });

test("a signed URL starts at the configured public origin, or at the address the server listens on, and never at the Host header", async () => {
  const configured = await listen({}, "http://192.168.1.20:4400/");
  const local = await listen();

  try {
    expect(await signWithHost(configured.origin, "evil.example")).toMatch(
      /^http:\/\/192\.168\.1\.20:4400\/files\/a\.txt\?grant=/,
    );
    expect(await signWithHost(local.origin, "evil.example/")).toMatch(
      new RegExp(`^${local.origin}/files/a\\.txt\\?grant=`),
    );
  } finally {
    await configured.dispose();
    await local.dispose();
  }
});

test("only so many grants are outstanding: the next sign is 429 until one is spent or expires", async () => {
  const host = await listen({ grants: 2 });

  try {
    const first = await sign(host.origin, "a.txt", "upsert");

    await sign(host.origin, "b.txt", "upsert");

    const refused = () => post(host.origin, "sign", intent("c.txt", "upsert"));

    expect((await refused()).status).toBe(429);
    expect((await put(first, "hello")).status).toBe(200);
    expect((await refused()).status).toBe(200);
    expect((await refused()).status).toBe(429);
    host.clock.at += 300_000;
    expect((await refused()).status).toBe(200);
  } finally {
    await host.dispose();
  }
});

test("only so many files are held, empty ones included: a new key is 507 and a replacement is not", async () => {
  const host = await listen({ files: 2 });

  try {
    expect([
      (await upload(host.origin, "a.txt", "upsert", "")).status,
      (await upload(host.origin, "b.txt", "upsert", "")).status,
      (await upload(host.origin, "c.txt", "upsert", "")).status,
      (await upload(host.origin, "a.txt", "upsert", "hello")).status,
    ]).toEqual([200, 200, 507, 200]);
  } finally {
    await host.dispose();
  }
});
